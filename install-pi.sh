#!/usr/bin/env bash
# Math Gran Prix — Raspberry Pi install script
# Run as root (or via sudo) on Raspberry Pi OS / Debian bookworm
# Usage: sudo bash install-pi.sh [--port 3050] [--user pi]

set -euo pipefail

# ── Defaults ──────────────────────────────────────────────────────────────────
MGP_PORT="${MGP_PORT:-3050}"
MGP_USER="${MGP_USER:-$(logname 2>/dev/null || echo pi)}"
MGP_DIR="/opt/math-gran-prix"
SERVICE_NAME="math-gran-prix"
NODE_MIN_MAJOR=20

# Parse args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --port)  MGP_PORT="$2";  shift 2 ;;
    --user)  MGP_USER="$2";  shift 2 ;;
    --dir)   MGP_DIR="$2";   shift 2 ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

echo "=== Math Gran Prix installer ==="
echo "  Port:    $MGP_PORT"
echo "  User:    $MGP_USER"
echo "  Install: $MGP_DIR"
echo ""

# ── Check we're root ──────────────────────────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
  echo "ERROR: Run with sudo or as root."
  exit 1
fi

# ── Install Node.js if needed ─────────────────────────────────────────────────
if command -v node &>/dev/null; then
  NODE_VER=$(node --version | sed 's/v//' | cut -d. -f1)
  if [[ "$NODE_VER" -lt "$NODE_MIN_MAJOR" ]]; then
    echo "Node.js $NODE_VER found but >= $NODE_MIN_MAJOR required. Updating..."
    INSTALL_NODE=1
  else
    echo "Node.js $(node --version) found. OK."
    INSTALL_NODE=0
  fi
else
  INSTALL_NODE=1
fi

if [[ "$INSTALL_NODE" -eq 1 ]]; then
  echo "Installing Node.js $NODE_MIN_MAJOR via NodeSource..."
  apt-get update -qq
  apt-get install -y -qq curl ca-certificates
  curl -fsSL https://deb.nodesource.com/setup_${NODE_MIN_MAJOR}.x | bash -
  apt-get install -y -qq nodejs
  echo "Node.js $(node --version) installed."
fi

# ── Copy files ────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Copying files to $MGP_DIR..."
mkdir -p "$MGP_DIR"
cp -r "$SCRIPT_DIR"/{app.js,index.html,styles.css,server.mjs,package.json,.nojekyll} "$MGP_DIR/" 2>/dev/null || true

# Copy optional assets if they exist
for f in favicon.ico; do
  [[ -f "$SCRIPT_DIR/$f" ]] && cp "$SCRIPT_DIR/$f" "$MGP_DIR/"
done

chown -R "$MGP_USER:$MGP_USER" "$MGP_DIR"

# ── Create systemd service ────────────────────────────────────────────────────
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"

echo "Writing systemd service to $SERVICE_FILE..."
cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=Math Gran Prix multiplayer game server
After=network.target
Wants=network-online.target

[Service]
Type=simple
User=${MGP_USER}
WorkingDirectory=${MGP_DIR}
Environment=PORT=${MGP_PORT}
Environment=HOST=0.0.0.0
ExecStart=/usr/bin/node ${MGP_DIR}/server.mjs
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

# ── Enable and start ──────────────────────────────────────────────────────────
echo "Enabling and starting $SERVICE_NAME..."
systemctl daemon-reload
systemctl enable "$SERVICE_NAME"
systemctl restart "$SERVICE_NAME"

# Wait a moment and check status
sleep 2
if systemctl is-active --quiet "$SERVICE_NAME"; then
  echo ""
  echo "✓ Math Gran Prix is running on port $MGP_PORT"
  echo ""
  # Try to get the Pi's LAN IP
  LAN_IP=$(hostname -I 2>/dev/null | awk '{print $1}')
  echo "  Local:   http://localhost:$MGP_PORT"
  [[ -n "$LAN_IP" ]] && echo "  Network: http://$LAN_IP:$MGP_PORT"
  echo ""
  echo "Useful commands:"
  echo "  sudo systemctl status $SERVICE_NAME    # check status"
  echo "  sudo journalctl -u $SERVICE_NAME -f    # tail logs"
  echo "  sudo systemctl restart $SERVICE_NAME   # restart"
  echo "  sudo systemctl stop $SERVICE_NAME      # stop"
else
  echo ""
  echo "ERROR: Service did not start. Check logs:"
  echo "  sudo journalctl -u $SERVICE_NAME -n 40"
  exit 1
fi
