export function Brand({name="فندق رؤية",href="/#home"}:{name?:string;href?:string}) {
  return <a className="brand" href={href} aria-label={name}>
    <span className="brand-mark" aria-hidden="true"><i/><b/><em/></span>
    <span className="brand-type"><strong>{name}</strong><small lang="en">ROYA HOTEL</small></span>
  </a>;
}
