const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const HttpError = require('../utils/HttpError');

const sign = (user) => jwt.sign({ sub: user._id.toString(), email: user.email }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

// A guest's conversations move to the account on register/login.
async function claimGuestChats(req, user) {
  const guestId = req.get('x-guest-id');
  if (guestId) await Conversation.updateMany({ guestId }, { $set: { userId: user._id }, $unset: { guestId: 1 } });
}

exports.register = async (req, res) => {
  const { email, password, name } = req.valid.body;
  if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');
  const user = await User.create({ email, name, passwordHash: await bcrypt.hash(password, 12) });
  await claimGuestChats(req, user);
  res.status(201).json({ token: sign(user), user: user.toPublic() });
};

exports.login = async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  await claimGuestChats(req, user);
  res.json({ token: sign(user), user: user.toPublic() });
};

exports.me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user: user.toPublic() });
};
