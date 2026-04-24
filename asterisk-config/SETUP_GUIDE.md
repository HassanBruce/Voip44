# Asterisk Server Setup Guide

## Step 1 — Install Asterisk on your server

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install asterisk asterisk-core-sounds-en

# Or compile from source for latest version:
# https://www.asterisk.org/downloads/
```

## Step 2 — Copy config files

```bash
sudo cp sip.conf /etc/asterisk/sip.conf
sudo cp extensions.conf /etc/asterisk/extensions.conf
sudo cp http.conf /etc/asterisk/http.conf
sudo cp manager.conf /etc/asterisk/manager.conf
```

## Step 3 — Generate SSL certificate (for WebRTC)

```bash
sudo mkdir -p /etc/asterisk/keys
cd /etc/asterisk/keys

# Self-signed (for testing):
sudo openssl req -new -x509 -days 365 -nodes \
  -out asterisk.crt -keyout asterisk.key \
  -subj "/CN=YOUR_SERVER_IP"

sudo chown asterisk:asterisk /etc/asterisk/keys/*
sudo chmod 600 /etc/asterisk/keys/asterisk.key
```

## Step 4 — Add an extension manually (or use the platform)

Edit `/etc/asterisk/sip.conf` and add:

```ini
[1001]
type=friend
username=orgid_101
secret=GeneratedPasswordFromPlatform
host=dynamic
context=from-internal
callerid="Agent Name" <1001>
nat=force_rport,comedia
dtmfmode=rfc2833
allow=ulaw
allow=alaw
qualify=yes
```

Then reload: `sudo asterisk -rx "sip reload"`

## Step 5 — Configure .env in backend

```
AMI_HOST=YOUR_ASTERISK_SERVER_IP
AMI_PORT=5038
AMI_USERNAME=admin
AMI_PASSWORD=your_ami_password_here
```

## Step 6 — Open firewall ports

```bash
sudo ufw allow 5060/udp    # SIP
sudo ufw allow 5060/tcp    # SIP TCP
sudo ufw allow 8089/tcp    # WebSocket (WSS) for browser
sudo ufw allow 10000:20000/udp  # RTP media
sudo ufw allow 5038/tcp    # AMI (restrict to backend IP!)
```

## Step 7 — Test in browser

1. Create an extension in the platform web panel
2. Open the Dialer page
3. Click "SIP Settings" and enter your Asterisk server IP
4. Click "Register SIP"
5. Dial another extension number

## Troubleshooting

- Check Asterisk logs: `sudo asterisk -rx "core show channels"`
- View SIP registrations: `sudo asterisk -rx "sip show peers"`  
- AMI test: `telnet YOUR_SERVER 5038`
- Browser console: check for WebSocket connection errors
