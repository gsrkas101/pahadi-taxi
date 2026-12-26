# Joins src/ into the single index.html that you open.   python build.py
import pathlib
d=pathlib.Path(__file__).parent; s=d/'src'
o=(s/'00_head.html').read_text(encoding='utf8')
for f in sorted(s.glob('*.js')): o+=f.read_text(encoding='utf8')+'\n'
(d/'index.html').write_text(o+'</script>\n</body>\n</html>\n',encoding='utf8'); print(len(o)//1024,'KB')
