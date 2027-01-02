#!/bin/zsh
# Installs the speech model that records new lines (VoxCPM2, about 10 GB with its libraries) next to the project, in ../ses-modeli.
# Only needed to record new or changed lines: every line so far is in assets/voice. It downloads, so ask the player first.
# Needs Python 3.10 to 3.12: PYTHON=/path/to/python3.12 tools/setup-voices.sh      On Windows use tools/voices.ps1 -Setup.
set -e
home="${SES_MODELI:-${0:A:h:h:h}/ses-modeli}"
python="${PYTHON:-python3}"
mkdir -p "$home"
cd "$home"
[ -x venv/bin/python ] || "$python" -m venv venv
venv/bin/python -m pip install torch==2.9.1 torchaudio==2.9.1 voxcpm==2.0.3 soundfile av huggingface_hub
HF_HOME="$home/hf" HF_HUB_DISABLE_TELEMETRY=1 \
  venv/bin/python -c "from huggingface_hub import snapshot_download as s; print('ready,', s('openbmb/VoxCPM2', local_dir='VoxCPM2'))"
