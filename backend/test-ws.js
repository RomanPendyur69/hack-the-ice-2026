const { io } = require('socket.io-client');

const socket = io('http://localhost:3000', {
  transports: ['websocket'],
});

console.log('?? Connecting to simulation server...');

socket.on('connect', () => {
  console.log('? Connected to simulation server\n');
});

socket.on('new_order', (data) => {
  console.log(`\n?? New Order #${data.id}: ${data.from} ? ${data.to} (${data.distance}km, ${data.price}?)`);
});

socket.on('log', (data) => {
  const emoji = data.decision === 'TAKE' ? '?' : data.decision === 'BID' ? '??' : '??';
  console.log(`${emoji} Decision: ${data.decision} | Score: ${data.score}`);
});

socket.on('summary', (data) => {
  console.log(`\n?? Simulation Summary:`);
  console.log(`   Total orders: ${data.totalOrders}`);
  console.log(`   Recommended: ${data.recommended}`);
  console.log(`   Suppressed: ${data.suppressed}`);
  console.log(`   Recommendation rate: ${data.recommendationRate}%`);
});

socket.on('disconnect', () => {
  console.log('\n? Disconnected');
});

socket.on('error', (err) => {
  console.error('Error:', err.message);
});
