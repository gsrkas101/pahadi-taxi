# Joins src/ into the single index.html that you open.   python build.py
import pathlib, base64
d=pathlib.Path(__file__).parent; s=d/'src'
o=(s/'00_head.html').read_text(encoding='utf8')
# the picture behind the first loading page stands in the head, so that it shows before the rest of the file is here
o=o.replace('--cover:none',"--cover:url(data:image/webp;base64,"+base64.b64encode((d/'assets/start.webp').read_bytes()).decode()+")")
# pictures travel inside the file
o+='const ASSET = {'+', '.join(f"{f.stem}: 'data:image/webp;base64,{base64.b64encode(f.read_bytes()).decode()}'" for f in sorted((d/'assets').glob('*.webp')) if f.stem != 'start')+'};\n'
# and the worn mountain ranges, packed (tools/massif.py)
o+='const RANGES = {'+', '.join(f"{f.stem}: '{base64.b64encode(f.read_bytes()).decode()}'" for f in sorted((d/'assets').glob('*.z')))+'};\n'
for f in sorted(s.glob('*.js')): o+=f.read_text(encoding='utf8')+'\n'
(d/'index.html').write_text(o+'</script>\n</body>\n</html>\n',encoding='utf8'); print(len(o)//1024,'KB')
