// Short excerpts from the public chat-app repository (github.com/ShivamUdiya44/chat-app),
// shown in the skills stage. Indentation is tidied; the code itself is unchanged.
export const snippets = [
  {
    file: 'sockets/privateChat.js',
    code: `socket.on('private message', async (data) => {
  if (!data || typeof data !== 'object') return;

  const { receiverId, message } = data;
  const trimmedMessage = message.trim();

  // Verify that the receiver is an accepted contact
  if (!(await areContacts(socket.userId, receiverId))) {
    socket.emit(
      'private message error',
      'You can only message accepted contacts.'
    );
    return;
  }

  // Save message using permanent user IDs
  const newMessage = await PrivateMessage.create({
    senderId: socket.userId,
    receiverId: receiverId,
    senderName: socket.user.fullName,
    message: trimmedMessage
  });

  // Deliver to all active sockets of the receiver
  const receiverSockets = users.getSocketIds(receiverId);

  receiverSockets.forEach((socketId) => {
    io.to(socketId).emit('private message', newMessage);
  });
});
`,
  },
  {
    file: 'controllers/user.js',
    code: `// Escape special regex characters
const escapedSearch = search.replace(
  /[.*+?^\${}()|[\\]\\\\]/g,
  '\\\\$&'
);

const users = await User.find({
  username: {
    $regex: escapedSearch,
    $options: 'i'
  },
  _id: { $ne: req.user._id }
})
  .select('_id fullName username')
  .limit(10)
  .lean();

return res.status(200).json({
  users
});
`,
  },
  {
    file: 'messages.js',
    code: `export function displayMessage(data) {
  const messageElement = document.createElement('div');

  const sender = document.createElement('strong');
  sender.textContent = data.fullName;

  const content = document.createElement('p');
  content.textContent = data.message;

  const time = document.createElement('small');
  time.textContent = new Date(data.createdAt)
    .toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

  messageElement.appendChild(sender);
  messageElement.appendChild(content);
  messageElement.appendChild(time);

  messages.appendChild(messageElement);
  messages.scrollTop = messages.scrollHeight;
}
`,
  },
]
