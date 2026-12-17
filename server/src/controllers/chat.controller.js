const Conversation = require('../models/Conversation');
const chatService = require('../services/chatService');
const HttpError = require('../utils/HttpError');

const owner = (req) => (req.user ? { userId: req.user.id } : { guestId: req.guestId });

const serialize = (c) => ({
  id: c._id.toString(),
  title: c.title,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
  messages: c.messages,
});

async function findOwned(req, id) {
  const convo = await Conversation.findOne({ _id: id, ...owner(req) });
  if (!convo) throw new HttpError(404, 'Conversation not found');
  return convo;
}

exports.send = async (req, res) => {
  const { message, conversationId } = req.valid.body;
  const convo = conversationId
    ? await findOwned(req, conversationId)
    : new Conversation({ ...owner(req), title: message.slice(0, 60) });

  const reply = await chatService.answer(convo.messages, message);

  convo.messages.push({ role: 'user', content: message }, { role: 'assistant', ...reply });
  await convo.save();
  res.json({ conversationId: convo._id.toString(), message: convo.messages.at(-1) });
};

exports.list = async (req, res) => {
  const convos = await Conversation.find(owner(req)).select('title updatedAt').sort({ updatedAt: -1 }).limit(100).lean();
  res.json(convos.map((c) => ({ id: c._id.toString(), title: c.title, updatedAt: c.updatedAt })));
};

exports.get = async (req, res) => {
  res.json(serialize(await findOwned(req, req.valid.params.id)));
};

exports.remove = async (req, res) => {
  const { deletedCount } = await Conversation.deleteOne({ _id: req.valid.params.id, ...owner(req) });
  if (!deletedCount) throw new HttpError(404, 'Conversation not found');
  res.status(204).end();
};
