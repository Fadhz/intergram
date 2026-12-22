// CloudLinux/cPanel Passenger loads a CommonJS startup file.
import('./server.js')
  .then(({ startChatServer }) => startChatServer())
  .catch(error => {
    console.error(error.message);
    process.exit(1);
  });
