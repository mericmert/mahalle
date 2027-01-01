#!/bin/zsh
# Installs the speech model that records new lines (Supertonic 3, about 560 MB) next to the project, in ../ses-modeli.
# Only needed to record new or changed lines: every line so far is in assets/voice. It downloads, so ask the player first.
# Needs Python 3.12 or later: PYTHON=/path/to/python3 tools/setup-voices.sh
set -e
home="${SES_MODELI:-${0:A:h:h:h}/ses-modeli}"
python="${PYTHON:-python3}"
mkdir -p "$home"
cd "$home"
[ -x venv/bin/python ] || "$python" -m venv venv
venv/bin/python -m pip install supertonic==1.3.1 numpy==2.6.0 onnxruntime==1.32.0 soundfile==0.14.0 huggingface_hub==2.9.0
SUPERTONIC_CACHE_DIR="$home/model" HF_HOME="$home/hf" HF_HUB_DISABLE_TELEMETRY=1 \
  venv/bin/python -c "from supertonic import TTS; print('ready,', TTS(auto_download=True).sample_rate, 'Hz')"
