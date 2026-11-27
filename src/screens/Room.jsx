import { useEffect, useState } from 'react';
import Logo from '../Logo.jsx';
import { socket, ask, getPlayerId } from '../socket.js';
import { navigate } from '../navigate.js';
import JoinForm from './JoinForm.jsx';
import Lobby from './Lobby.jsx';

// Everything that happens inside one room. Works out whether this
// browser still needs to pick a name, then shows the right screen.
export default function Room({ code }) {
  const playerId = getPlayerId();
  const [status, setStatus] = useState('loading'); // loading | missing | name | in | removed
  const [state, setState] = useState(null);

  useEffect(() => {
    async function enter() {
      const res = await ask('enterRoom', { code, playerId });
      if (!res.exists) return setStatus('missing');
      setState(res.state);
      setStatus(res.joined ? 'in' : 'name');
    }
    const onState = (s) => setState(s);
    const onRemoved = () => setStatus('removed');

    socket.on('roomState', onState);
    socket.on('removed', onRemoved);
    socket.on('connect', enter); // also re-enters after a dropped connection
    if (socket.connected) enter();
    return () => {
      socket.off('roomState', onState);
      socket.off('removed', onRemoved);
      socket.off('connect', enter);
    };
  }, [code, playerId]);

  if (status === 'loading') {
    return <main className="screen center"><p className="tagline">Finding room {code}…</p></main>;
  }
  if (status === 'missing' || status === 'removed') {
    return (
      <main className="screen center">
        <Logo small />
        <p className="tagline">
          {status === 'missing'
            ? `Room ${code} doesn't exist. It may have expired.`
            : 'The host removed you from this room.'}
        </p>
        <button className="primary" onClick={() => navigate('/')}>Go to Home</button>
      </main>
    );
  }
  if (status === 'name') {
    return (
      <JoinForm
        code={code}
        isHost={state?.hostId === playerId}
        onJoined={(s) => { setState(s); setStatus('in'); }}
      />
    );
  }
  return <Lobby state={state} playerId={playerId} />;
}
