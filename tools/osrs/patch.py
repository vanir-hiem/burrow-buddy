# Patches a fresh copy of osrscachereader 1.1.3 (BSD-2) so it reads the current OSRS cache and runs
# without worker threads. Run from the folder that holds node_modules/osrscachereader. See README.md.
import re, sys
R = 'node_modules/osrscachereader/src/cacheReader/'
def edit(f, old, new):
    s = open(R + f).read()
    if new in s: return
    assert old in s, (f, old[:60]); open(R + f, 'w').write(s.replace(old, new, 1))

# Items: 32-bit model ids (opcodes 44-54) and newer opcodes (RuneLite ItemLoader, 2026).
edit('loaders/ItemLoader.js', "        } else if (opcode == 65) {", '''        } else if (opcode == 15) { def.isTradeable = false;
        } else if (opcode == 44) { def.inventoryModel = dataview.readInt32();
        } else if (opcode == 45) { def.maleModel0 = dataview.readInt32(); def.maleOffset = dataview.readUint8();
        } else if (opcode == 46) { def.maleModel1 = dataview.readInt32();
        } else if (opcode == 47) { def.maleModel2 = dataview.readInt32();
        } else if (opcode == 48) { def.femaleModel0 = dataview.readInt32(); def.femaleOffset = dataview.readUint8();
        } else if (opcode == 49) { def.femaleModel1 = dataview.readInt32();
        } else if (opcode == 50) { def.femaleModel2 = dataview.readInt32();
        } else if (opcode >= 51 && opcode <= 54) { dataview.readInt32();
        } else if (opcode == 99) { dataview.readUint16();
        } else if (opcode == 160) { def.stackable = 2;
        } else if (opcode == 161) { const n = dataview.readUint16(); for (let i = 0; i < n; i++) dataview.readUint16();
        } else if (opcode == 200) { dataview.readUint8(); dataview.readUint8(); dataview.readString();
        } else if (opcode == 201) { dataview.readUint8(); dataview.readUint16(); dataview.readUint16(); dataview.readInt32(); dataview.readInt32(); dataview.readString();
        } else if (opcode == 202) { dataview.readUint8(); dataview.readUint16(); dataview.readUint16(); dataview.readUint16(); dataview.readInt32(); dataview.readInt32(); dataview.readString();
        } else if (opcode == 251) {
        } else if (opcode == 65) {''')
# Body kits: 32-bit model ids (opcode 5) and chathead ids (70-79).
edit('loaders/KitLoader.js', '''            case 3:
                def.nonSelectable = true;
                break;
''', '''            case 3:
                def.nonSelectable = true;
                break;

            case 5:
                var length = dataview.readUint8();
                def.models = [];
                for (var index = 0; index < length; ++index) def.models[index] = dataview.readInt32();
                break;
''')
edit('loaders/KitLoader.js', '''                    def.chatheadModels[opcode - 60] = dataview.readUint16();
                } else {''', '''                    def.chatheadModels[opcode - 60] = dataview.readUint16();
                } else if (opcode >= 70 && opcode < 80) {
                    if (def.chatheadModels == undefined) def.chatheadModels = [];
                    def.chatheadModels[opcode - 70] = dataview.readInt32();
                } else {''')
# No worker pool: Bidoof reads a handful of files, on its own background process.
edit('CacheRequester.js', 'this.workerPool = new WorkerPool(8);', 'this.workerPool = null; // Bidoof: no worker threads')
print('patched')
