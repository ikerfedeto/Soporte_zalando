const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(
/\{\/\* --- HEADER ---\*\/\}[\s\S]*?\{activeTab === 'chat' && \(/,
`{/* --- HEADER --- */}
      <header className="h-16 bg-white border-b border-border flex justify-between items-center px-6 flex-shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="font-extrabold text-2xl tracking-tight text-[#FF6900]">
            zalando
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm font-medium">
          <button
            onClick={() => setShowSupportPanel(!showSupportPanel)}
            className={
              "flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-colors " +
              (showSupportPanel
                ? "bg-[#FF6900]/10 text-[#FF6900]"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200")
            }
          >
            <Headphones className="w-4 h-4" />
            Ayuda
          </button>
          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
            <User className="w-5 h-5 text-gray-600" />
          </div>
        </div>
      </header>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 flex justify-center bg-gray-50 p-4 sm:p-8 overflow-hidden">
        
        {/* --- CHAT AREA --- */}
        <section className="flex flex-col w-full max-w-4xl bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden flex-1">
          <div className="bg-[#1A1A1A] text-white p-5 flex items-center gap-4 flex-shrink-0">
            <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-lg">Asistente Virtual Zalando</h2>
              <p className="text-xs text-gray-300">Gestión de cambios y atención al cliente automatizada</p>
            </div>
          </div>`
);

let parts = code.split('          {/* ORDERS TAB */}');
if (parts.length === 2) {
  let lowerPart = parts[1];
  let animatePresenceIndex = lowerPart.indexOf('</AnimatePresence>');
  if (animatePresenceIndex !== -1) {
    let afterAnimate = lowerPart.substring(animatePresenceIndex + '</AnimatePresence>'.length);
    code = parts[0].replace('            </section>\n          )}', '        </section>\n      </main>') + afterAnimate;
  }
}

// Remove the unused footer from line 1170 down
code = code.replace(/\{\/\* --- FOOTER ---\*\/\}[\s\S]*?<\/footer>/, '');

fs.writeFileSync('src/App.tsx', code);
console.log('Done!');
