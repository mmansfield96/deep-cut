import { useEffect, useState } from 'react';
import Logo from '../Logo.jsx';
import { socket, ask, getPlayerId, setPlayerId } from '../socket.js';
import { navigate } from '../navigate.js';
import JoinForm from './JoinForm.jsx';
import Lobby from './Lobby.jsx';
import Question from './Question.jsx';
import Results from './Results.jsx';
import Final from './Final.jsx';

// Everything that happens inside one room. Works out whether this
// browser still needs to pick a name, then shows the right screen.
export default function Room({ code }) {
  const [playerId, setPid] = useState(getPlayerId);
  const [status, setStatus] = useState('loading'); // loading | missing | name | in | removed
  const [state, setState] = useState(null);
  const [myAnswer, setMyAnswer] = useState(null); // { q, text }: my answer, remembered across a refresh

  useEffect(() => {
    async function enter() {
      const res = await ask('enterRoom', { code, playerId });
      if (!res.exists) return setStatus('missing');
      setState(res.state);
      setMyAnswer(res.myAnswer ? { q: res.state.questionIndex, text: res.myAnswer } : null);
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
        onJoined={(res) => {
          if (res.playerId && res.playerId !== playerId) {
            // Took back an away player: this tab becomes that player.
            setPlayerId(res.playerId);
            setPid(res.playerId);
          }
          setMyAnswer(res.myAnswer ? { q: res.state.questionIndex, text: res.myAnswer } : null);
          setState(res.state);
          setStatus('in');
        }}
      />
    );
  }
  const me = state.players.find((p) => p.id === playerId);
  switch (state.phase) {
    case 'getReady':
    case 'question':
      return <Question state={state} me={me} initialAnswer={myAnswer?.q === state.questionIndex ? myAnswer.text : null} />;
    case 'results':
      return <Results state={state} playerId={playerId} />;
    case 'final':
      return <Final state={state} playerId={playerId} />;
    default:
      return <Lobby state={state} playerId={playerId} />;
  }
}
