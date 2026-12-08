"""Open each .docx in LibreOffice, update the table of contents and fields,
then write <name>.pdf and a TOC-populated <name>.docx next to the output path.
Usage: python3 convert.py in.docx out_dir [basename]"""
import os, subprocess, sys, tempfile, time, uno
from com.sun.star.beans import PropertyValue

def pv(n, v):
    p = PropertyValue(); p.Name = n; p.Value = v; return p

def connect():
    local = uno.getComponentContext()
    resolver = local.ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver', local)
    for _ in range(60):
        try:
            return resolver.resolve('uno:pipe,name=fctdoc;urp;StarOffice.ComponentContext')
        except Exception:
            time.sleep(0.5)
    raise RuntimeError('soffice did not start')

def main():
    src, outdir = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    base = sys.argv[3] if len(sys.argv) > 3 else os.path.splitext(os.path.basename(src))[0]
    proc = subprocess.Popen(['soffice', '--headless', '--invisible', '--norestore', '--nologo',
                             '-env:UserInstallation=file://' + os.path.join(tempfile.gettempdir(), 'fct-lo-profile') + '',
                             '--accept=pipe,name=fctdoc;urp;'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        ctx = connect()
        desktop = ctx.ServiceManager.createInstanceWithContext('com.sun.star.frame.Desktop', ctx)
        doc = desktop.loadComponentFromURL(uno.systemPathToFileUrl(src), '_blank', 0, (pv('Hidden', True),))
        for _ in range(2):  # second pass settles page numbers after the TOC itself grows
            idx = doc.getDocumentIndexes()
            for i in range(idx.getCount()):
                idx.getByIndex(i).update()
            doc.getTextFields().refresh()
            doc.refresh()
        os.makedirs(outdir, exist_ok=True)
        doc.storeToURL(uno.systemPathToFileUrl(os.path.join(outdir, base + '.pdf')),
                       (pv('FilterName', 'writer_pdf_Export'),))
        doc.storeToURL(uno.systemPathToFileUrl(os.path.join(outdir, base + '.docx')),
                       (pv('FilterName', 'MS Word 2007 XML'),))
        doc.close(True)
    finally:
        proc.terminate()
        try: proc.wait(10)
        except Exception: proc.kill()

main()
