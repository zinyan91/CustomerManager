import json
import os
import pathlib
import subprocess
import time
from http.client import HTTPConnection

base = pathlib.Path.cwd()
nginx = os.environ['FELIX_NGINX']
routes = json.loads(pathlib.Path('vercel.json').read_text())['redirects']
hosts = ['www','pdf-reader','app','office-tool','partition','uninstaller','download-manager']
crm = 'crm.felixhome.tech'
site = pathlib.Path('www/crm')
(site / 'src').mkdir(parents=True)
(site / 'index.html').write_text('spa')
(site / 'file.txt').write_text('static')
(site / 'src' / 'session.html').write_text('session')
config = pathlib.Path('stage.conf').read_text().replace('/srv/felix-stage/www/crm', str(site))
config = config.replace('127.0.0.1:3000;', '127.0.0.1:18081;')
pathlib.Path('nginx.conf').write_text("""
daemon off;
pid nginx.pid;
error_log stderr;
events {}
http {
    access_log off;
    client_body_temp_path body;
    proxy_temp_path proxy;
    fastcgi_temp_path fastcgi;
    scgi_temp_path scgi;
    uwsgi_temp_path uwsgi;
""" + config + '}')
args = [nginx, '-e', 'stderr', '-p', str(base)+'/', '-c', 'nginx.conf']
subprocess.run(args + ['-t'],check=True)
def request(host, path):
    connection = HTTPConnection('127.0.0.1',18080,timeout=4)
    try:
        connection.request('GET',path,headers={'Host':host})
        response = connection.getresponse()
        headers = {k.lower(): v for k, v in response.getheaders()}
        return response.status, response.getheader('Location'), response.read().decode(), headers
    finally:
        connection.close()

session_ancestors = 'frame-ancestors https://office.felixhome.tech https://docs.felixhome.tech https://tracuu.felixhome.tech https://reports.felixhome.tech'

node = subprocess.Popen(['./node','-e',"""require('node:http').createServer((req,res)=>{
    res.end(req.headers.host+req.url)
}).listen(18081,'127.0.0.1')"""])
try:
    server = subprocess.Popen(args)
    try:
        time.sleep(0.7)
        if server.poll() is not None or node.poll() is not None:
            raise RuntimeError('Không khởi động được máy thử')
        for rule in routes:
            path = rule['source'].replace(':userId','demo-42')
            query = '?check=1&next=a%20b'
            if rule.get('has'):
                query += '&tab='+rule['has'][0]['value']
            expected = rule['destination'].replace(':userId','demo-42')+query
            status, location, _, _ = request(crm,path+query)
            if (status,location) != (307,expected):
                raise ValueError((path,status,location,expected))
        for path, expected in [('/customers','spa'),('/file.txt','static')]:
            status, location, body, headers = request(crm,path)
            if (status, location, body) != (200, None, expected):
                raise ValueError(path)
            if headers.get('x-content-type-options') != 'nosniff':
                raise ValueError((path, 'x-content-type-options', headers))
            if headers.get('referrer-policy') != 'strict-origin-when-cross-origin':
                raise ValueError((path, 'referrer-policy', headers))
            if headers.get('strict-transport-security') != 'max-age=31536000; includeSubDomains':
                raise ValueError((path, 'hsts', headers))
            if headers.get('x-frame-options') != 'DENY':
                raise ValueError((path, 'x-frame-options', headers))
            if "frame-ancestors 'none'" not in headers.get('content-security-policy', ''):
                raise ValueError((path, 'csp', headers))
        for path in ['/src/session.html', '/session.html']:
            status, location, body, headers = request(crm, path)
            if (status, location, body) != (200, None, 'session'):
                raise ValueError((path, status, location, body))
            if headers.get('x-content-type-options') != 'nosniff':
                raise ValueError((path, 'x-content-type-options', headers))
            if headers.get('x-frame-options') is not None:
                raise ValueError((path, 'unexpected x-frame-options', headers))
            csp = headers.get('content-security-policy', '')
            if session_ancestors not in csp or "frame-ancestors 'none'" in csp:
                raise ValueError((path, 'session csp', csp))
        for name in hosts:
            host = name+'.felixhome.tech'
            status, location, body, _ = request(host,'/test?q=1')
            if (status, location, body) != (200, None, host+'/test?q=1'):
                raise ValueError(host)
        if request('unknown.invalid','/')[0] != 404:
            raise ValueError('Host')
        print(len(routes),'redirects OK, SPA OK, static OK, security headers OK,',len(hosts),'hosts OK, default 404 OK')
    finally:
        server.terminate()
        server.wait(timeout=5)
finally:
    node.terminate()
    node.wait(timeout=5)
