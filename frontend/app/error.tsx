"use client";
export default function ErrorPage({reset}:{error:Error;reset:()=>void}) {
 return <main className="loginpage"><section className="card"><h1>We couldn't load this screen.</h1><p>Please reload the workspace to continue.</p><div className="growth-actions"><button className="button" onClick={reset}>Try again</button><a className="button secondary" href="/">Open workspace</a></div></section></main>;
}
