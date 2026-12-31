// Build a self-contained practice page without shipping Android's bridge.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const resource=f=>fs.readFileSync(path.join(root,'web',f),'utf8');
const html=resource('index.html')
  .replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g,(_,f)=>'<style>'+resource(f)+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,f)=>'<script>'+resource(f)+'</script>');
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
fs.writeFileSync(path.join(root,'dist','TwinBlade.html'),html,'utf8');
console.log('Offline board exported');
