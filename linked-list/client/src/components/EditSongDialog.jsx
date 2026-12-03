import { useState } from 'react';
import Modal from './Modal';

const field = 'h-11 w-full rounded-ctl border border-border bg-raised px-3 text-sm text-text placeholder:text-muted';

function EditSongForm({ song, onSave, onClose }) {
  const [title, setTitle] = useState(song.title);
  const [band, setBand] = useState(song.band);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!title.trim() || !band.trim()) return setError('Enter a song title and a band name.');
    setBusy(true);
    try {
      await onSave(song.id, { title: title.trim(), band: band.trim() });
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-song-title" className="text-sm font-medium">Song Title</label>
        <input id="edit-song-title" className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-song-band" className="text-sm font-medium">Band</label>
        <input id="edit-song-band" className={field} value={band} onChange={(e) => setBand(e.target.value)} maxLength={200} />
      </div>
      <p className="text-xs text-muted">Changes show in every playlist that has this song.</p>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">{error}</p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="h-11 rounded-ctl border border-border px-4 text-sm font-medium hover:bg-active">
          Cancel
        </button>
        <button type="submit" disabled={busy} className="h-11 rounded-ctl bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
          {busy ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}

// song: the song being edited, or null while closed.
export default function EditSongDialog({ song, onClose, onSave }) {
  return (
    <Modal open={song !== null} onClose={onClose} title="Edit Song">
      {song && <EditSongForm key={song.id} song={song} onSave={onSave} onClose={onClose} />}
    </Modal>
  );
}
