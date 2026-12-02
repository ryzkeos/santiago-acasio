import { app } from './app.js';
import { rebuildQueues } from './queues/queueManager.js';

const PORT = process.env.PORT || 4000;

// DB is already open (connection.js runs on import); rebuild before accepting requests.
rebuildQueues();

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
