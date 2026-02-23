#!/usr/bin/env node

const axios = require('axios');
const chalk = require('chalk');
const fs = require('fs');
const { formatDistanceToNow } = require('date-fns');
const readline = require('readline');

// Load configuration
const config = JSON.parse(fs.readFileSync('./config.json', 'utf8'));

// Okta API configuration
const oktaBaseUrl = `https://${config.oktaDomain}/api/v1`;
const apiToken = config.apiToken;

// State
const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
let lastTimestamp = oneHourAgo.toISOString();
let eventCount = 0;
let isPaused = false;
let pollInterval = null;
const seenEventIds = new Set(); // Track event UUIDs we've already displayed
const MAX_SEEN_EVENTS = 1000; // Limit memory usage by capping the set size

// Header configuration
const HEADER_LINES = 7; // Lines reserved for header

// Event type emoji mapping
const eventEmojis = {
  // Authentication events
  'user.session.start': '🔓',
  'user.session.end': '🔒',
  'user.authentication.auth_via_mfa': '🔐',
  'user.authentication.verify': '✔️',
  'user.authentication.sso': '🎫',
  'user.authentication.auth_via_radius': '📡',
  'user.authentication.auth_via_password': '🔑',
  'user.authentication.auth_via_IWA': '🪟',

  // OAuth/Token events
  'system.oauth2.token.grant_access_token': '🎟️',
  'system.oauth2.token.revoke_access_token': '🔴',
  'system.oauth2.token.refresh_access_token': '🔄',
  'system.api_token.create': '🎟️',
  'system.api_token.revoke': '❌',

  // MFA events
  'user.mfa.factor.activate': '📱',
  'user.mfa.factor.deactivate': '📴',
  'user.mfa.factor.reset': '🔄',
  'user.mfa.factor.update': '🔧',

  // Application events
  'application.user_membership.add': '➕',
  'application.user_membership.remove': '➖',
  'application.lifecycle.create': '🆕',
  'application.lifecycle.update': '🔄',
  'application.lifecycle.delete': '🗑️',

  // Account events
  'user.account.lock': '🚫',
  'user.account.unlock': '✅',
  'user.account.update_password': '🔑',
  'user.account.reset_password': '🔄',
  'user.account.update_profile': '👤',

  // User lifecycle
  'user.lifecycle.create': '👤',
  'user.lifecycle.activate': '✨',
  'user.lifecycle.deactivate': '💤',
  'user.lifecycle.delete': '🗑️',
  'user.lifecycle.suspend': '⏸️',
  'user.lifecycle.unsuspend': '▶️',

  // Policy events
  'policy.lifecycle.create': '📝',
  'policy.lifecycle.update': '📝',
  'policy.lifecycle.delete': '🗑️',
  'policy.lifecycle.activate': '✅',
  'policy.lifecycle.deactivate': '❌',
  'policy.rule.activate': '⚡',
  'policy.rule.deactivate': '⏸️',
  'policy.rule.add': '➕',
  'policy.rule.update': '✏️',
  'policy.rule.delete': '➖',

  // Security events
  'security.threat.detected': '⚠️',
  'security.attack.start': '🚨',
  'security.attack.end': '🛡️',

  // Group events
  'group.lifecycle.create': '👥',
  'group.user_membership.add': '➕',
  'group.user_membership.remove': '➖'
};

// Outcome emoji
const getOutcomeEmoji = (outcome) => {
  switch (outcome) {
    case 'SUCCESS': return '✅';
    case 'FAILURE': return '❌';
    case 'SKIPPED': return '⏭️';
    case 'ALLOW': return '✅';
    case 'DENY': return '🚫';
    case 'CHALLENGE': return '❓';
    case 'UNKNOWN': return '❔';
    default: return '◯';
  }
};

// Format severity with color
const formatSeverity = (severity) => {
  switch (severity) {
    case 'DEBUG': return chalk.gray(severity);
    case 'INFO': return chalk.green(severity);
    case 'WARN': return chalk.yellow(severity);
    case 'ERROR': return chalk.red(severity);
    default: return chalk.white(severity);
  }
};

// Write to scrolling area
const writeToScrollArea = (text) => {
  // Just write the text - it will automatically scroll in the scrolling region
  process.stdout.write(text + '\n');
};

// Draw the static header
const drawHeader = () => {
  const width = process.stdout.columns || 80;

  // Save cursor position
  process.stdout.write('\x1b7');

  // Draw header at top (outside scrolling region)
  process.stdout.write('\x1b[1;1H'); // Line 1
  process.stdout.write('\x1b[K'); // Clear line
  process.stdout.write(chalk.bgBlue.white.bold(`  🔐 Okta Live Log Viewer`.padEnd(width)));

  process.stdout.write('\x1b[2;1H'); // Line 2
  process.stdout.write('\x1b[K');
  process.stdout.write(chalk.bgBlue.white.bold(`  ${config.oktaDomain}`.padEnd(width)));

  process.stdout.write('\x1b[3;1H'); // Line 3
  process.stdout.write('\x1b[K');
  process.stdout.write(chalk.bgBlue.white.bold(''.padEnd(width)));

  process.stdout.write('\x1b[4;1H'); // Line 4 - Status line
  process.stdout.write('\x1b[K');
  const statusText = isPaused ?
    chalk.yellow(`⏸️  Paused | Events: ${eventCount}`) :
    chalk.green(`✨ Active | Events: ${eventCount} | ${new Date().toLocaleTimeString()}`);
  process.stdout.write(statusText.padEnd(width));

  process.stdout.write('\x1b[5;1H'); // Line 5
  process.stdout.write('\x1b[K');
  process.stdout.write(chalk.gray('Controls: [q]uit | [c]lear | [p]ause | Real-time: 2s polling ⚡').padEnd(width));

  process.stdout.write('\x1b[6;1H'); // Line 6
  process.stdout.write('\x1b[K');
  process.stdout.write(chalk.gray('─'.repeat(width)));

  process.stdout.write('\x1b[7;1H'); // Line 7 - blank line
  process.stdout.write('\x1b[K');

  // Restore cursor position
  process.stdout.write('\x1b8');
};

// Update just the status line (line 4)
const updateStatusLine = () => {
  const width = process.stdout.columns || 80;

  // Save cursor position
  process.stdout.write('\x1b7');

  // Move to line 4 (status line)
  process.stdout.write('\x1b[4;1H');
  process.stdout.write('\x1b[K'); // Clear line

  const statusText = isPaused ?
    chalk.yellow(`⏸️  Paused | Events: ${eventCount}`) :
    chalk.green(`✨ Active | Events: ${eventCount} | ${new Date().toLocaleTimeString()}`);
  process.stdout.write(statusText.padEnd(width));

  // Restore cursor position
  process.stdout.write('\x1b8');
};

// Setup scrolling region (from line HEADER_LINES+1 to bottom)
const setupScrollRegion = () => {
  const height = process.stdout.rows || 24;
  // Set scrolling region from line 8 to bottom
  process.stdout.write(`\x1b[${HEADER_LINES + 1};${height}r`);
  // Move cursor to start of scrolling region
  process.stdout.write(`\x1b[${HEADER_LINES + 1};1H`);
};

// Format log event
const formatLogEvent = (event) => {
  const emoji = eventEmojis[event.eventType] || '📌';
  const outcomeEmoji = getOutcomeEmoji(event.outcome?.result);
  const timestamp = new Date(event.published).toLocaleString();
  const timeAgo = chalk.gray(`(${formatDistanceToNow(new Date(event.published), { addSuffix: true })})`);

  const actorName = event.actor?.displayName || event.actor?.alternateId || 'System';
  const targetName = event.target?.[0]?.displayName || event.target?.[0]?.alternateId || 'N/A';
  const clientIp = event.client?.ipAddress || 'N/A';

  writeToScrollArea('');
  writeToScrollArea(`${emoji} ${formatSeverity(event.severity)} ${outcomeEmoji} ${chalk.cyan(timestamp)} ${timeAgo}`);
  writeToScrollArea(`  ${chalk.bold('Type:')} ${chalk.yellow(event.eventType)}`);
  writeToScrollArea(`  ${chalk.bold('Actor:')} ${chalk.green(actorName)} ${chalk.gray('→')} ${chalk.bold('Target:')} ${chalk.blue(targetName)}`);
  writeToScrollArea(`  ${chalk.bold('IP:')} ${clientIp}`);

  if (event.outcome?.reason) {
    writeToScrollArea(`  ${chalk.bold('Reason:')} ${event.outcome.reason}`);
  }

  if (event.displayMessage) {
    writeToScrollArea(`  ${chalk.bold('Message:')} ${event.displayMessage}`);
  }
};

// Fetch logs from Okta
const fetchLogs = async () => {
  if (isPaused) return;

  try {
    const response = await axios.get(`${oktaBaseUrl}/logs`, {
      headers: {
        'Authorization': `SSWS ${apiToken}`,
        'Accept': 'application/json'
      },
      params: {
        since: lastTimestamp,
        sortOrder: 'ASCENDING',
        limit: 100
      }
    });

    const logs = response.data;

    if (logs.length > 0) {
      let newEventsCount = 0;

      logs.forEach(log => {
        // Skip if we've already seen this event
        if (seenEventIds.has(log.uuid)) {
          return;
        }

        // Mark this event as seen
        seenEventIds.add(log.uuid);

        // Display the event
        formatLogEvent(log);
        eventCount++;
        newEventsCount++;
      });

      // Limit memory usage - keep only the last MAX_SEEN_EVENTS
      if (seenEventIds.size > MAX_SEEN_EVENTS) {
        const eventArray = Array.from(seenEventIds);
        const toKeep = eventArray.slice(-MAX_SEEN_EVENTS);
        seenEventIds.clear();
        toKeep.forEach(id => seenEventIds.add(id));
      }

      // Update last timestamp to the most recent log
      lastTimestamp = logs[logs.length - 1].published;

      // Only update status if we displayed new events
      if (newEventsCount > 0) {
        updateStatusLine();
      }
    }
  } catch (error) {
    const errorMsg = error.response?.data?.errorSummary || error.message;
    const errorCode = error.response?.data?.errorCode || '';
    const statusCode = error.response?.status || '';

    writeToScrollArea('');
    writeToScrollArea(chalk.red(`❌ Error fetching logs: ${errorMsg}`));
    if (statusCode) {
      writeToScrollArea(chalk.red(`   HTTP Status: ${statusCode}${errorCode ? ` | Error Code: ${errorCode}` : ''}`));
    }
    if (error.response?.data?.errorCauses) {
      writeToScrollArea(chalk.red(`   Details: ${JSON.stringify(error.response.data.errorCauses)}`));
    }
  }
};

// Handle keyboard input
readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) {
  process.stdin.setRawMode(true);
}

process.stdin.on('keypress', (str, key) => {
  if (key.ctrl && key.name === 'c') {
    cleanup();
    process.exit(0);
  }

  if (key.name === 'q') {
    cleanup();
    process.exit(0);
  }

  if (key.name === 'c') {
    // Clear only the scrolling region
    const height = process.stdout.rows || 24;
    for (let i = HEADER_LINES + 1; i <= height; i++) {
      process.stdout.write(`\x1b[${i};1H\x1b[K`);
    }
    // Move cursor back to start of scroll region
    process.stdout.write(`\x1b[${HEADER_LINES + 1};1H`);
    eventCount = 0;
    seenEventIds.clear(); // Clear seen events so they can be shown again
    updateStatusLine();
    writeToScrollArea(chalk.green('🧹 Screen cleared'));
  }

  if (key.name === 'p') {
    isPaused = !isPaused;
    updateStatusLine();
  }
});

// Cleanup function
const cleanup = () => {
  if (pollInterval) clearInterval(pollInterval);
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
  }
  // Reset scrolling region
  process.stdout.write('\x1b[r');
  // Move to bottom
  const height = process.stdout.rows || 24;
  process.stdout.write(`\x1b[${height};1H\n`);
  console.log(chalk.yellow('👋 Goodbye!'));
};

// Handle window resize
process.stdout.on('resize', () => {
  drawHeader();
  setupScrollRegion();
  writeToScrollArea(chalk.yellow('📐 Window resized'));
});

// Initial setup
const init = async () => {
  // Clear screen
  process.stdout.write('\x1b[2J');
  process.stdout.write('\x1b[H');

  // Draw static header
  drawHeader();

  // Setup scrolling region
  setupScrollRegion();

  // Write initial messages in scroll area
  writeToScrollArea(chalk.green.bold('🚀 Okta Live Log Viewer Started!'));
  writeToScrollArea(chalk.gray('Loading recent events (last hour)...'));
  writeToScrollArea(chalk.gray('Real-time polling: every 2 seconds ⚡'));
  writeToScrollArea('');

  // Fetch initial logs
  await fetchLogs();

  // Set up polling interval (every 2 seconds to avoid rate limiting)
  pollInterval = setInterval(fetchLogs, 2000);
};

// Handle cleanup on exit
process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});

process.on('exit', () => {
  // Reset scrolling region on exit
  process.stdout.write('\x1b[r');
});

// Start the application
init();
