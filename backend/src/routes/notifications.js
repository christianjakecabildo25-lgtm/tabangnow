const express = require('express');
const { body, param } = require('express-validator');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { asyncHandler, validate } = require('../middleware/common');

const router = express.Router();
router.use(auth);

// GET /notifications  - the signed-in user's newest 50, plus the unread count
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [notifications, unread] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);
    res.json({ notifications, unread });
  })
);

// PATCH /notifications/read-all
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ ok: true });
  })
);

// PATCH /notifications/:id/read
router.patch(
  '/:id/read',
  [param('id').isMongoId()],
  validate,
  asyncHandler(async (req, res) => {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { read: true },
      { new: true }
    );
    if (!n) return res.status(404).json({ message: 'Notification not found' });
    return res.json({ notification: n });
  })
);

// POST /notifications/push-token  - the phone registers its Expo push token
router.post(
  '/push-token',
  [body('token').isString().matches(/^Expo(nent)?PushToken\[.+\]$/).withMessage('Invalid push token')],
  validate,
  asyncHandler(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $addToSet: { pushTokens: req.body.token } });
    res.json({ ok: true });
  })
);

module.exports = router;