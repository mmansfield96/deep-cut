// End of the game. Step 5 turns this into the ranked leaderboard
// with a Play again button.
export default function Final({ state }) {
  return (
    <main className="screen center">
      <p className="label">Game over</p>
      <h2 className="prompt">That's all {state.totalQuestions} questions!</h2>
      <p className="tagline">The leaderboard and Play again come in step 5.</p>
    </main>
  );
}
