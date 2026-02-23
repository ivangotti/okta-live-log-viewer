# 🔐 Okta Live Log Viewer

A beautiful, real-time terminal UI for monitoring Okta system logs. Watch authentication events, MFA verifications, token grants, policy changes, and more as they happen - all from your terminal.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen.svg)

## ✨ Features

- **Real-time Streaming** - See Okta events as they happen (2-second polling)
- **Fixed Header** - Clean UI with header that stays at the top while content scrolls
- **Event Deduplication** - Smart filtering to show each event only once
- **All Event Types** - Comprehensive coverage of Okta events:
  - 🔐 Authentication (MFA, SSO, password, RADIUS)
  - 🎟️ OAuth/Token grants and revocations
  - 📱 MFA factor management
  - 👤 User lifecycle events
  - 📝 Policy and rule changes
  - 🆕 Application management
  - 👥 Group operations
  - ⚠️ Security threats
- **Color-Coded** - Easy-to-read severity levels (INFO, WARN, ERROR)
- **Rich Information** - View actor, target, IP address, timestamps, and messages
- **Interactive Controls** - Pause, clear, and quit with keyboard shortcuts
- **Memory Efficient** - Automatic cleanup of old event tracking

## 📸 Screenshot

```
  🔐 Okta Live Log Viewer
  your-domain.okta.com

✨ Active | Events: 42 | 4:30:13 PM
Controls: [q]uit | [c]lear | [p]ause | Real-time: 2s polling ⚡
────────────────────────────────────────────────────────────

🔐 INFO ✅ 2/23/2026, 3:34:36 PM (about 1 hour ago)
  Type: user.authentication.auth_via_mfa
  Actor: Ivan Gotti → Target: Ivan Gotti
  IP: 130.41.14.23
  Message: Authentication of user via MFA

🎫 INFO ✅ 2/23/2026, 3:35:12 PM (55 minutes ago)
  Type: user.authentication.sso
  Actor: Jane Doe → Target: ServiceNow
  IP: 192.168.1.100
  Message: User single sign on to app
```

## 🚀 Installation

### Prerequisites

- Node.js 14.0.0 or higher
- Okta API token with read access to system logs
- Okta domain

### Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/ivangotti/okta-live-log-viewer.git
   cd okta-live-log-viewer
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure your Okta credentials**
   ```bash
   cp config.example.json config.json
   ```

4. **Edit `config.json`** with your credentials:
   ```json
   {
     "oktaDomain": "your-domain.okta.com",
     "apiToken": "your-okta-api-token-here"
   }
   ```

### Getting an Okta API Token

1. Log in to your Okta Admin Console
2. Go to **Security** → **API** → **Tokens**
3. Click **Create Token**
4. Give it a name (e.g., "Log Viewer")
5. Copy the token immediately (you won't see it again!)
6. Paste it into your `config.json`

## 🎯 Usage

### Start the viewer

```bash
npm start
```

### Keyboard Controls

- **`q`** - Quit the application
- **`c`** - Clear the screen and event history
- **`p`** - Pause/Resume event polling
- **`Ctrl+C`** - Force quit

### What You'll See

The viewer loads the last hour of events on startup and then continuously polls for new events every 2 seconds. Each event shows:

- **Event emoji** - Visual indicator of event type
- **Severity** - INFO (green), WARN (yellow), ERROR (red)
- **Outcome** - ✅ Success, ❌ Failure, 🚫 Deny
- **Timestamp** - Exact time and relative time ("5 minutes ago")
- **Event Type** - Full event type identifier
- **Actor → Target** - Who did what to whom
- **IP Address** - Source IP of the event
- **Reason** - Additional context (when available)
- **Message** - Human-readable description

## 🔧 Configuration

The `config.json` file supports the following options:

```json
{
  "oktaDomain": "your-domain.okta.com",
  "apiToken": "your-api-token"
}
```

**Note**: Never commit your `config.json` file! It's included in `.gitignore` for safety.

## 📋 Event Types Supported

### Authentication Events
- User session start/end
- MFA authentication
- SSO authentication
- Password authentication
- RADIUS authentication
- IWA authentication

### OAuth/Token Events
- Access token grants
- Access token revocations
- Token refreshes
- API token creation/revocation

### MFA Events
- Factor activation/deactivation
- Factor reset
- Factor updates

### User Lifecycle
- User creation/activation
- User deactivation/deletion
- User suspension/unsuspension
- Account lock/unlock
- Password updates/resets
- Profile updates

### Policy & Rules
- Policy creation/updates/deletion
- Policy activation/deactivation
- Rule activation/deactivation
- Rule add/update/delete

### Applications & Groups
- Application lifecycle events
- Application membership changes
- Group creation
- Group membership changes

### Security Events
- Threat detection
- Attack start/end notifications

## 🛠️ Technical Details

### Architecture

- **Language**: Node.js
- **Dependencies**:
  - `axios` - HTTP client for Okta API calls
  - `chalk` - Terminal color formatting
  - `date-fns` - Time formatting and relative dates
  - `ora` - Loading spinners

### API Rate Limiting

The viewer polls every 2 seconds to avoid hitting Okta API rate limits. The Okta System Log API has rate limits that vary by plan:

- Free/Developer: 50 requests per minute
- Production: Higher limits based on your subscription

At 2-second intervals, this viewer makes ~30 requests per minute, staying well within most limits.

### Memory Management

The viewer tracks up to 1,000 recent event UUIDs to prevent duplicates. Older IDs are automatically removed to prevent memory growth.

## 🐛 Troubleshooting

### "API call exceeded" errors

If you see rate limit errors:
1. The viewer is already optimized for 2-second polling
2. Check if other applications are using your API token
3. Consider upgrading your Okta subscription for higher limits

### Events not appearing

1. Verify your API token has read access to system logs
2. Check that your `oktaDomain` is correct (don't include `https://`)
3. Ensure your Okta org has events being generated
4. Try the pause/resume feature (`p` key) to restart polling

### Header not staying fixed

The viewer uses ANSI escape sequences for the fixed header. If you're having issues:
1. Try a different terminal emulator (iTerm2, Terminal.app, etc.)
2. Ensure your terminal supports ANSI escape codes
3. Try resizing your terminal window

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details

## 👤 Author

**Ivan Gotti**
- Email: ivangotti@gmail.com
- GitHub: [@ivangotti](https://github.com/ivangotti)

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## ⭐ Show Your Support

Give a ⭐️ if this project helped you!

## 📚 Resources

- [Okta System Log API Documentation](https://developer.okta.com/docs/reference/api/system-log/)
- [Okta API Rate Limits](https://developer.okta.com/docs/reference/rate-limits/)
- [Creating Okta API Tokens](https://developer.okta.com/docs/guides/create-an-api-token/)

---

Made with ❤️ by Ivan Gotti
