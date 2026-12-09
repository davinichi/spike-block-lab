const validName=name=>typeof name==='string'&&/^[A-Za-z0-9_-]{1,31}$/.test(name);
export function recordingReader(name,token){
 if(!validName(name)||!/^[a-f0-9]{24}$/.test(token))throw Error('Use 1 to 31 letters, numbers, hyphens or underscores for the recording name.');
 return `# SBL read-only CSV retrieval helper; user-selected slot is overwritten.\nimport runloop\nasync def main():\n    try:\n        try:\n            f = open('/flash/sbl_${name}.csv', 'rb')\n        except OSError as e:\n            if not e.args or e.args[0] != 2:\n                raise\n            try:\n                f = open('/sbl_${name}.csv', 'rb')\n            except OSError as legacy_error:\n                if legacy_error.args and legacy_error.args[0] in (2, 19):\n                    raise RuntimeError('SBL_NOT_FOUND:${name}')\n                raise\n        print('SBLCSV:${token}:BEGIN')\n        sequence, size, checksum = 0, 0, 2166136261\n        try:\n            while True:\n                data = f.read(96)\n                if not data:\n                    break\n                size += len(data)\n                if size > 2097152:\n                    raise ValueError('CSV exceeds 2 MiB')\n                for byte in data:\n                    checksum = ((checksum ^ byte) * 16777619) & 0xffffffff\n                print('SBLCSV:${token}:DATA:' + str(sequence) + ':' + ''.join('%02x' % byte for byte in data))\n                sequence += 1\n                await runloop.sleep_ms(5)\n        finally:\n            f.close()\n        print('SBLCSV:${token}:END:' + str(sequence) + ':' + str(size) + ':' + str(checksum))\n    except Exception as e:\n        print('SBLCSV:${token}:ERROR:' + str(e))\nrunloop.run(main())\n`;
}
export class RecordingReceiver{
 constructor(token,onProgress=()=>{}){this.prefix=`SBLCSV:${token}:`;this.onProgress=onProgress;this.buffer='';this.parts=[];this.size=0;this.hash=2166136261;this.started=false;this.finished=false;this.error=null;this.bytes=null;}
 push(text){
  if(this.finished)return;
  this.buffer+=text;if(this.buffer.length>8192){this.fail('The recording response is too long.');return;}
  let i;while(!this.finished&&(i=this.buffer.indexOf('\n'))>=0){const line=this.buffer.slice(0,i).replace(/\r$/,'');this.buffer=this.buffer.slice(i+1);if(line.startsWith(this.prefix))this.line(line.slice(this.prefix.length));}
 }
 fail(message){this.finished=true;this.error=Error(message);}
 line(line){
  if(line==='BEGIN'){if(this.started){this.fail('A duplicate recording response was received.');return;}this.started=true;return;}
  if(line.startsWith('ERROR:SBL_NOT_FOUND:')){const name=line.slice('ERROR:SBL_NOT_FOUND:'.length);this.fail(`Recording ${name} was not found. Use the same name as in the Start recording block.`);return;}
  if(line.startsWith('ERROR:')){this.fail('Cannot retrieve the recording: '+line.slice(6));return;}
  if(!this.started){this.fail('The recording start response is missing.');return;}
  const data=/^DATA:(\d+):([a-f0-9]+)$/.exec(line);
  if(data){if(Number(data[1])!==this.parts.length||data[2].length%2||data[2].length>192){this.fail('The recording data or sequence is invalid. Try retrieving it again.');return;}
   const bytes=Uint8Array.from(data[2].match(/../g).map(x=>parseInt(x,16)));this.size+=bytes.length;if(this.size>2097152){this.fail('The recording exceeds 2 MiB.');return;}
   for(const byte of bytes)this.hash=Math.imul(this.hash^byte,16777619)>>>0;this.parts.push(bytes);this.onProgress(this.size);return;
  }
  const end=/^END:(\d+):(\d+):(\d+)$/.exec(line);
  if(!end||Number(end[1])!==this.parts.length||Number(end[2])!==this.size||Number(end[3])!==this.hash){this.fail('Recording verification failed. Try retrieving it again.');return;}
  const bytes=new Uint8Array(this.size);let offset=0;for(const p of this.parts){bytes.set(p,offset);offset+=p.length;}
  try{new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{this.fail('The recording contains invalid text data.');return;}
  this.bytes=bytes;this.finished=true;
 }
}
