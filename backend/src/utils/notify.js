const Notification = require('../models/Notification');
const User = require('../models/User');

// Sends a message through Expo's push service. Failures are ignored.
async function sendPush(tokens, { title, body, data }) {
  if (!tokens || !tokens.length) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: 'default' }))),
    });
  } catch (err) {
    console.warn('Push failed:', err.message);
  }
}

// Saves an in-app notification and tries a push too.
// It never throws, so a notification problem cannot break the main request.
async function notify(userId, { title, body, data }) {
  try {
    if (!userId) return;
    await Notification.create({ user: userId, title, body, data: data || {} });
    const user = await User.findById(userId).select('pushTokens');
    await sendPush(user && user.pushTokens, { title, body, data: data || {} });
  } catch (err) {
    console.warn('Notify failed:', err.message);
  }
}

module.exports = { notify };