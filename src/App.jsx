import { useEffect, useState } from 'react';
import Home from './screens/Home.jsx';
import Room from './screens/Room.jsx';

// Picks the screen from the address: "/" is Home, "/room/K7QX" is a room.
export default function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const onChange = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);

  const match = path.match(/^\/room\/([A-Za-z0-9]{4})\/?$/);
  if (match) return <Room key={match[1].toUpperCase()} code={match[1].toUpperCase()} />;
  return <Home />;
}
