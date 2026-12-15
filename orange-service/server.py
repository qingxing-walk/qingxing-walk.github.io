import io, json, math, os, threading
from email.parser import BytesParser
from email.policy import default
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
from PIL import Image, UnidentifiedImageError
from ndf.example_models import squeezenet

PORT=int(os.environ.get('PORT','8000'))
LIMIT=8*1024*1024
ORIGIN='https://qingxing-walk.github.io'
Image.MAX_IMAGE_PIXELS=20_000_000
classifier=json.loads((Path(__file__).parent/'classifier.json').read_text(encoding='utf-8'))
weights=np.asarray(classifier['coefficients'])
model=squeezenet(include_softmax=False)
lock=threading.Lock()

def predict(raw):
    with Image.open(io.BytesIO(raw)) as im:
        if im.format not in ('JPEG','PNG','WEBP'): raise ValueError('unsupported image')
        image=im.convert('RGB').resize((227,227),Image.Resampling.LANCZOS)
    a=np.asarray(image,dtype=float)[None,...]
    # This reproduces Orange Image Analytics SqueezeNet preprocessing.
    b=a.copy(); b[:,:,0]=a[:,:,2]; b[:,:,2]=a[:,:,0]
    b-=np.array([104.006,116.669,122.679])
    with lock: features=np.asarray(model.predict([b])[0][0])
    score=float(np.dot(weights,features)+classifier['intercept'])
    prob=1/(1+math.exp(-max(-700,min(700,score))))
    return {'label':classifier['labels'][int(prob>=0.5)],'scores':dict(zip(classifier['labels'],[1-prob,prob]))}

class Handler(BaseHTTPRequestHandler):
    def reply(self,status,data):
        body=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        if self.headers.get('Origin')==ORIGIN:
            self.send_header('Access-Control-Allow-Origin',ORIGIN)
            self.send_header('Vary','Origin')
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        self.reply(200,{'status':'ok'} if self.path=='/health' else {'error':'not found'}) if self.path=='/health' else self.reply(404,{'error':'not found'})
    def do_POST(self):
        if self.path!='/predict': return self.reply(404,{'error':'not found'})
        try:
            length=int(self.headers.get('Content-Length','0'))
            if length<=0 or length>LIMIT: return self.reply(413,{'error':'�Ӥ��j�p�ݤp�� 8 MB'})
            ctype=self.headers.get('Content-Type','')
            if not ctype.startswith('multipart/form-data;'): raise ValueError('invalid form')
            msg=BytesParser(policy=default).parsebytes(('Content-Type: '+ctype+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+self.rfile.read(length))
            part=next((p for p in msg.iter_parts() if p.get_param('name',header='content-disposition')=='photo'),None)
            if part is None: raise ValueError('missing photo')
            self.reply(200,predict(part.get_payload(decode=True)))
        except (ValueError,UnidentifiedImageError,OSError,Image.DecompressionBombError): self.reply(400,{'error':'�L�kŪ���Ӥ��A�Шϥ� JPG�BPNG �� WebP�C'})
        except Exception: self.reply(500,{'error':'���ѼȮɵL�k�ϥΡA�еy��A�աC'})

if __name__=='__main__':
    ThreadingHTTPServer(('0.0.0.0',PORT),Handler).serve_forever()
