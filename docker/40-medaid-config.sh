#!/bin/sh
# Writes config.js at container start from environment variables.
# Secrets never reach the browser: only whether each key is set.
set -e
# placeholder values copied from .env.example ("your-...") count as not set
real() { case "$1" in ""|your-*) return 1 ;; *) return 0 ;; esac; }
flag() { real "$1" && echo true || echo false; }
cat > /usr/share/nginx/html/config.js <<CONF
// Generated at container start by docker/40-medaid-config.sh
window.MEDAID_CONFIG = {
  abhaConfigured: $( real "$ABDM_CLIENT_ID" && real "$ABDM_CLIENT_SECRET" && echo true || echo false ),
  abhaEnv: "${ABDM_ENV:-sandbox}",
  smsConfigured: $(flag "$SMS_API_KEY"),
  speechProvider: "${SPEECH_PROVIDER:-browser}"
};
CONF
echo "Med-Aid config: ABHA keys $( real "$ABDM_CLIENT_ID" && real "$ABDM_CLIENT_SECRET" && echo set || echo 'not set — demo mode' ), SMS key $( real "$SMS_API_KEY" && echo set || echo 'not set' )"
