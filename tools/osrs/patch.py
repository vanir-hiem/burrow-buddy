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
# No worker pool: the app reads a handful of files, on its own background process.
edit('CacheRequester.js', 'this.workerPool = new WorkerPool(8);', 'this.workerPool = null; // Burrow Buddy: no worker threads')
print('patched')

# 0.13.0: NPCs (pets and random events). The library's NPC reader is older than the current game files, so this
# replaces it with a reader that follows RuneLite's current NpcLoader (BSD-2): only the parts the app uses are kept,
# everything else is read and skipped so the following fields line up.
p = R + 'loaders/NpcLoader.js'
s = open(p).read()
a = s.find('    handleOpcode(def, opcode, dataview) {')
b = s.index('\n    }\n', a) + 7 if a >= 0 else 0
s = s[:a] + '''    handleOpcode(def, opcode, dv) {
        const u8 = () => dv.readUint8(), u16 = () => dv.readUint16(), i32 = () => dv.readInt32(), str = () => dv.readString();
        if (opcode == 0) return;
        if (opcode == 1) { const n = u8(); def.models = []; for (let i = 0; i < n; i++) def.models.push(u16()); }
        else if (opcode == 2) def.name = str();
        else if (opcode == 12) def.size = u8();
        else if (opcode == 13) def.standingAnimation = u16();
        else if (opcode == 14) def.walkingAnimation = u16();
        else if (opcode == 15 || opcode == 16 || opcode == 18) u16();
        else if (opcode == 17) { def.walkingAnimation = u16(); u16(); u16(); u16(); }
        else if (opcode >= 30 && opcode < 35) { const t = str(); if (!def.actions) def.actions = []; def.actions[opcode - 30] = t.toLowerCase() == 'hidden' ? undefined : t; }
        else if (opcode == 40) { const n = u8(); def.recolorToFind = []; def.recolorToReplace = []; for (let i = 0; i < n; i++) { def.recolorToFind.push(u16()); def.recolorToReplace.push(u16()); } }
        else if (opcode == 41) { const n = u8(); def.retextureToFind = []; def.retextureToReplace = []; for (let i = 0; i < n; i++) { def.retextureToFind.push(u16()); def.retextureToReplace.push(u16()); } }
        else if (opcode == 42) u16();
        else if (opcode == 60) { const n = u8(); for (let i = 0; i < n; i++) u16(); }
        else if (opcode == 61) { const n = u8(); def.models = []; for (let i = 0; i < n; i++) def.models.push(i32()); }
        else if (opcode == 62) { const n = u8(); for (let i = 0; i < n; i++) i32(); }
        else if (opcode >= 74 && opcode <= 79) u16();
        else if (opcode == 93 || opcode == 99 || opcode == 107 || opcode == 109 || opcode == 111 || opcode == 122 || opcode == 123 || opcode == 129 || opcode == 130 || opcode == 145 || opcode == 147) { if (opcode == 122) def.isFollower = true; }
        else if (opcode == 95) def.combatLevel = u16();
        else if (opcode == 97) def.widthScale = u16();
        else if (opcode == 98) def.heightScale = u16();
        else if (opcode == 100 || opcode == 101) dv.readInt8();
        else if (opcode == 102) { const bf = u8(); for (let i = 0; i < 8; i++) if (bf & (1 << i)) { dv.readBigSmart2(); dv.readUnsignedShortSmartMinusOne(); } }
        else if (opcode == 103 || opcode == 114 || opcode == 116 || opcode == 124 || opcode == 126 || opcode == 146) u16();
        else if (opcode == 115 || opcode == 117) { u16(); u16(); u16(); u16(); }
        else if (opcode == 106 || opcode == 118) { u16(); u16(); if (opcode == 118) u16(); const n = u8(); for (let i = 0; i <= n; i++) u16(); }
        else if (opcode == 249) { const n = u8(); for (let i = 0; i < n; i++) { const isStr = u8() == 1; dv.readUint24(); if (isStr) str(); else i32(); } }
        else if (opcode == 251) { u8(); u8(); str(); }
        else if (opcode == 252) { u8(); u16(); u16(); i32(); i32(); str(); }
        else if (opcode == 253) { u8(); u16(); u16(); u16(); i32(); i32(); str(); }
        else throw new Error('NPC ' + def.id + ': unknown field ' + opcode);
    }
''' + s[b:] if 'unknown field' not in s else s
open(p, 'w').write(s)
print('patched npcs')

# 0.13.0: spot animations (the graphics of skill cape emotes) now store 32-bit model ids (opcode 3), and some name
# themselves (opcode 9 is a debug name) or turn off clicking (opcode 10). Same as RuneLite's SpotAnimLoader.
edit('loaders/SpotAnimLoader.js', '''        } else if (opcode == 4) {
            def.resizeX = dataview.readUint16();''', '''        } else if (opcode == 3) {
            def.modelId = dataview.readInt32();
        } else if (opcode == 10) {
            def.clickable = false;
        } else if (opcode == 4) {
            def.resizeX = dataview.readUint16();''')
print('patched spot anims')

# 0.18.0 Spaces: scenery (objects) uses newer opcodes too: 6/7 are 32-bit model ids, 96-102 (RuneLite ObjectLoader, 2026).
edit('loaders/ObjectLoader.js', "        } else if (opcode == 94) {", """        } else if (opcode == 6 || opcode == 7) {
            var length = dataview.readUint8();
            if (length > 0) { def.objectTypes = opcode == 6 ? [] : null; def.objectModels = [];
                for (var index = 0; index < length; ++index) { def.objectModels.push(dataview.readInt32()); if (opcode == 6) def.objectTypes.push(dataview.readUint8()); } }
        } else if (opcode == 96) { def.raise = dataview.readUint8();
        } else if (opcode == 97 || opcode == 98) {
            dataview.readUint16(); dataview.readUint16(); if (opcode == 98) dataview.readInt24();
            var length = dataview.readUint8(); for (var index = 0; index <= length; ++index) dataview.readInt24();
        } else if (opcode == 100) { dataview.readUint8(); dataview.readUint8(); dataview.readString();
        } else if (opcode == 101) { dataview.readUint8(); dataview.readUint16(); dataview.readUint16(); dataview.readInt32(); dataview.readInt32(); dataview.readString();
        } else if (opcode == 102) { dataview.readUint8(); dataview.readUint16(); dataview.readUint16(); dataview.readUint16(); dataview.readInt32(); dataview.readInt32(); dataview.readString();
        } else if (opcode == 94) {""")
