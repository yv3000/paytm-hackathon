"""Copy the source to a clean folder and execute documented installation gates."""
from pathlib import Path
import shutil,subprocess,tempfile,os,time,urllib.request,json
root=Path(__file__).resolve().parents[1]
target=Path(tempfile.mkdtemp(prefix='restock-fresh-'))/'repo'
shutil.copytree(root,target,ignore=shutil.ignore_patterns('.git','.venv','node_modules','.next','__pycache__','.pytest_cache','*.db','*.db-*','.env','*.tsbuildinfo','test-results'))
print('Clean folder:',target,flush=True)
def run(args,cwd=target,env=None):subprocess.run(args,cwd=cwd,env=env,check=True)
run(['python3.12','-m','venv','.venv'])
python=str(target/'.venv/bin/python')
run([python,'-m','pip','install','-q','-r','backend/requirements.txt'])
shutil.copy(target/'.env.example',target/'.env')
run([python,'scripts/seed.py'],target/'backend')
run([python,'scripts/generate_invoices.py'],target/'backend')
run([python,'-m','pytest','-q'],target/'backend')
run([python,'scripts/smoke_e2e.py'],target/'backend')
run(['npm','ci','--no-audit','--no-fund'],target/'frontend')
env={**os.environ,'NEXT_PUBLIC_API_URL':'http://localhost:8101'}
run(['npm','run','build'],target/'frontend',env)
run(['npx','tsc','--noEmit'],target/'frontend')
logs=(target/'startup.log').open('w')
backend=subprocess.Popen([python,'-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8101'],cwd=target/'backend',stdout=logs,stderr=logs)
frontend=subprocess.Popen(['npm','run','start','--','--port','3101'],cwd=target/'frontend',env=env,stdout=logs,stderr=logs)
try:
    for url in ['http://localhost:8101/health','http://localhost:3101']:
        for attempt in range(40):
            try:
                with urllib.request.urlopen(url,timeout=2) as response:
                    assert response.status==200
                    if url.endswith('health'):assert json.load(response)=={'status':'ok','simulated':True}
                break
            except Exception:
                if attempt==39:raise
                time.sleep(.5)
        print('PASS startup:',url,flush=True)
finally:
    backend.terminate();frontend.terminate();backend.wait(timeout=10);frontend.wait(timeout=10);logs.close()
print('PASS: fresh-folder README setup, tests, smoke, production build, TypeScript and both HTTP servers',flush=True)
