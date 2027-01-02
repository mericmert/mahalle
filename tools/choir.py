"""Lets VoxCPM2 speak many lines at once. Used by say.py.

Most of a step's time goes on starting work, not on the work itself, so eight lines take hardly longer than one. Every line
has a seat with its own place in the sequence; when it ends, the next line takes the seat. The sums are those of the
model's own `_inference`, only side by side.
"""
import torch
import torch.nn.functional as F
from voxcpm.modules.minicpm4.model import apply_rotary_pos_emb


class Choir:
    def __init__(self, tts, seats, room=768, steps=10, cfg=2.0):
        self.t, self.seats, self.room, self.n, self.cfg = tts, seats, room, steps, cfg
        self.device, self.dtype = tts.device, tts._dtype()
        c, self.caches = tts.config.lm_config, []
        for lm in (tts.base_lm, tts.residual_lm):
            self.caches.append(torch.zeros(2, len(lm.layers), seats, c.num_key_value_heads, room, lm.layers[0].self_attn.head_dim,
                                           device=self.device, dtype=self.dtype))
        self.jobs = [None] * seats
        self.pos = torch.zeros(seats, dtype=torch.long, device=self.device)
        self.rows = torch.arange(seats, device=self.device)
        self.hidden = torch.zeros(2, seats, c.hidden_size, device=self.device, dtype=self.dtype)
        self.last = torch.zeros(seats, tts.patch_size, tts.feat_dim, device=self.device, dtype=self.dtype)

    def busy(self):
        return sum(j is not None for j in self.jobs)

    @torch.inference_mode()
    def add(self, job, text, prompt=None):
        """Seat a line. prompt: what build_prompt_cache() gives for a reference clip, or None for a voice described in the text."""
        t, d = self.t, self.device
        ids = t.text_tokenizer((prompt['prompt_text'] if prompt else '') + text) + [t.audio_start_token]
        words = torch.tensor(ids, dtype=torch.long)
        blank = torch.zeros(len(ids), t.patch_size, t.feat_dim)
        if prompt:
            r_ids, r_feat, r_words, r_sound = t._make_ref_prefix(prompt['ref_audio_feat'], words.device)
            p = prompt['audio_feat']
            tokens = torch.cat([r_ids.long(), words, torch.zeros(len(p), dtype=torch.long)])
            feat = torch.cat([r_feat, blank, p])
            is_word = torch.cat([r_words, torch.ones(len(ids)), torch.zeros(len(p))])
            is_sound = torch.cat([r_sound, torch.zeros(len(ids)), torch.ones(len(p))])
            before = min(3, len(p))
        else:
            tokens, feat, is_word, is_sound, before = words, blank, torch.ones(len(ids)), torch.zeros(len(ids)), 0
        tokens, feat = tokens[None].to(d), feat[None].to(d, self.dtype)
        is_word, is_sound = (m[None, :, None].to(d, self.dtype) for m in (is_word, is_sound))
        size, target = tokens.size(1), len(t.text_tokenizer(text))
        most = min(6 * target + 10, self.room - size - 1)
        if most < 10: raise ValueError('line too long: ' + text)
        sound = t.enc_to_lm_proj(t.feat_encoder(feat))
        scale = t.config.lm_config.scale_emb if t.config.lm_config.use_mup else 1.0
        h, kept = t.base_lm(inputs_embeds=is_word * t.base_lm.embed_tokens(tokens) * scale + is_sound * sound, is_causal=True)
        h = t.fsq_layer(h) * is_sound + h * is_word
        r, kept2 = t.residual_lm(inputs_embeds=t.fusion_concat_proj(torch.cat((h, is_sound * sound), -1)), is_causal=True)
        s = self.jobs.index(None)
        for cache, kv in zip(self.caches, (kept, kept2)):
            for i, (k, v) in enumerate(kv):
                cache[0, i, s, :, :size], cache[1, i, s, :, :size] = k[0], v[0]
        self.hidden[0, s], self.hidden[1, s] = h[0, -1], r[0, -1]
        self.pos[s], self.last[s] = size, feat[0, -1]
        self.jobs[s] = {'job': job, 'out': list(feat[0, len(feat[0]) - before:].unsqueeze(1)) if before else [], 'before': before, 'made': 0, 'most': most}

    def _lm(self, lm, cache, x, end):
        """One step of a language model for all seats, each at its own position."""
        rope = None
        if lm.rope_emb is not None: rope = [q[:, None, None] for q in lm.rope_emb(self.pos)]
        mask = (torch.arange(end, device=self.device)[None] <= self.pos[:, None])[:, None, None]
        for i, layer in enumerate(lm.layers):
            a, b = layer.self_attn, len(x)
            y = layer.input_layernorm(x)
            q = a.q_proj(y).view(b, a.num_heads, 1, a.head_dim)
            k = a.k_proj(y).view(b, a.num_key_value_heads, 1, a.head_dim)
            v = a.v_proj(y).view(b, a.num_key_value_heads, 1, a.head_dim)
            if rope: q, k = apply_rotary_pos_emb(q, k, *rope)
            ks, vs = cache[0, i], cache[1, i]
            ks[self.rows, :, self.pos], vs[self.rows, :, self.pos] = k[:, :, 0], v[:, :, 0]
            y = F.scaled_dot_product_attention(q, ks[:, :, :end], vs[:, :, :end], attn_mask=mask, enable_gqa=True)
            x = x + a.o_proj(y.reshape(b, -1))
            x = x + layer.mlp(layer.post_attention_layernorm(x))
        return lm.norm(x)

    @torch.inference_mode()
    def step(self, temperature=1.0):
        """A sixth of a second more of every line. Gives back [(job, steps of sound, steps to cut off in front, good)] for lines that ended."""
        t = self.t
        mu = torch.cat((t.lm_to_dit_proj(self.hidden[0]), t.res_to_dit_proj(self.hidden[1])), -1)
        made = t.feat_decoder(mu=mu, patch_size=t.patch_size, cond=self.last.transpose(1, 2).contiguous(), n_timesteps=self.n,
                              cfg_value=self.cfg, temperature=temperature).transpose(1, 2)
        stop = t.stop_head(t.stop_actn(t.stop_proj(self.hidden[0]))).argmax(-1).tolist()
        self.last = made.clone()
        done = []
        for s, j in enumerate(self.jobs):
            if not j: continue
            j['out'].append(made[s:s + 1])
            j['made'] += 1
            ended = stop[s] == 1 and j['made'] > 3
            if ended or j['made'] >= j['most']:
                z = torch.cat(j['out']).reshape(1, -1, t.feat_dim).transpose(1, 2).float().cpu()
                done.append((j['job'], z, j['before'], ended))
                self.jobs[s] = None
                self.pos[s] = 0
        if self.busy():
            end = max(1, int(self.pos.max()) + 1)
            x = t.enc_to_lm_proj(t.feat_encoder(made.unsqueeze(1)))[:, 0]
            h = t.fsq_layer(self._lm(t.base_lm, self.caches[0], x, end))
            r = self._lm(t.residual_lm, self.caches[1], t.fusion_concat_proj(torch.cat((h, x), -1)), end)
            self.hidden = torch.stack((h, r))
            self.pos += torch.tensor([j is not None for j in self.jobs], device=self.device)
        return done
