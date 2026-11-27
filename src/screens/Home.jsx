export default function Home() {
  function createRoom() {
    // Step 2 makes this create a real room.
    alert('Rooms come in step 2.');
  }

  return (
    <main className="screen center">
      <h1 className="logo" aria-label="Deep Cut">
        <img className="logo-mark" src="/de-logo.png" alt="" />
        <span aria-hidden="true">ep Cut</span>
      </h1>
      <p className="tagline">Name something nobody else would. Rare answers score big.</p>
      <button className="primary" onClick={createRoom}>Create a room</button>
    </main>
  );
}
