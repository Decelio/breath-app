# The clickable preview with invented people: bash tests/tools/preview/build.sh [folder]; publish the folder as a private artifact (never the site).
set -e; cd "$(dirname "$0")/../../.."; O=${1:-/tmp/preview}; rm -rf "$O"; mkdir -p "$O/img"; cp -r www/. "$O"/; mv "$O/index.html" "$O/app.html"; cp tests/tools/preview/index.html tests/tools/preview/fake.js "$O"/
cp website/img/breath-icon.png website/img/breath-favicon.png "$O/img/"; sed -e "s#new URLSearchParams(location.search)#new URLSearchParams('c=ABCD2345\&t=s\&n=3\&l=fa')#" -e "s#(navigator.language || '').slice(0, 2)#'fa'#" -e "s#url(/fonts/#url(fonts/#g" website/join.html > "$O/join.html"
python3 - "$O" <<'P'
import sys,re; p=sys.argv[1]+'/app.html'; s=open(p,encoding='utf8').read(); assert s.count('<script src="config.js"></script>')==1; s=s.replace('<script src="config.js"></script>','<script src="fake.js"></script>\n<script src="config.js"></script>'); open(p,'w',encoding='utf8').write(s)
P
find "$O" -type f | wc -l; du -sh "$O"
# Into few files: scripts, styles and fonts go into the page. Maps are not drawn in a preview. Of every theme only the picture of Home.
python3 - "$O" <<'P'
import sys,re,base64,pathlib,shutil; o=pathlib.Path(sys.argv[1]); s=(o/'app.html').read_text(encoding='utf8'); b64=lambda f: base64.b64encode(f.read_bytes()).decode()
def js(m):
    f=m.group(1)
    if 'maplibre' in f: return ''
    return '<script>/* '+f+' */\n'+(o/f).read_text(encoding='utf8').replace('</script','<\\/script')+'\n</script>'
s=re.sub(r'<script src="([^"]+)"[^>]*></script>',js,s)
def css(m):
    f=m.group(1)
    return '' if 'maplibre' in f else '<style>'+re.sub(r'url\([\'"]?(?:\./)?(fonts/[^)\'"]+)[\'"]?\)',lambda x:'url(data:font/woff2;base64,'+b64(o/x.group(1))+')',(o/f).read_text(encoding='utf8'))+'</style>'
s=re.sub(r'<link rel="stylesheet" href="([^"]+)"[^>]*>',css,s); (o/'app.html').write_text(s,encoding='utf8')
for f in ('index.html','join.html'):
    p=o/f; x=p.read_text(encoding='utf8'); x=re.sub(r'url\((fonts/[^)]+)\)',lambda m:'url(data:font/woff2;base64,'+b64(o/m.group(1))+')' if (o/m.group(1)).exists() else 'url()',x); p.write_text(x,encoding='utf8')
keep={'index.html','app.html','join.html','breath-logo.webp','logo.png','img/breath-icon.png','img/breath-favicon.png'}|{str(f.relative_to(o)) for f in o.glob('looks/*/home.webp')}
for f in list(o.rglob('*')):
    if f.is_file() and str(f.relative_to(o)) not in keep: f.unlink()
P
find "$O" -type f | sort; ls -la "$O"/*.html
