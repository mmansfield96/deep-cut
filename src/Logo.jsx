// The Deep Cut title, with the DE mark standing in for "De".
export default function Logo({ small = false }) {
  return (
    <h1 className={small ? 'logo logo-small' : 'logo'} aria-label="Deep Cut">
      <img className="logo-mark" src="/de-logo.png" alt="" />
      <span aria-hidden="true">ep Cut</span>
    </h1>
  );
}
