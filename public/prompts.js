/*
  rarebit: the question bank.

  Each prompt has:
    text     the question
    answers  a list of [name, pct, "other spellings, comma separated"]
             pct = roughly what percent of players give that answer
    ignore   (optional) words that don't matter, e.g. "sort" so that
             "bubble" and "bubble sort" count as the same answer
    exact    (optional) true = no typo fixing (short answers like "ip")

  The pct numbers are rough guesses, not real data yet.
  Swap them for class-poll results or real player counts when you have them.
*/

const PROMPTS = [
  {
    text: "Name a programming language",
    answers: [
      ["Python", 28, "py, python3"], ["JavaScript", 18, "js"], ["Java", 14], ["C++", 9, "cpp, c plus plus"],
      ["C", 6], ["C#", 5, "c sharp, csharp"], ["Scratch", 3], ["Swift", 2], ["Rust", 2], ["Go", 2, "golang"],
      ["Ruby", 1.5], ["PHP", 1.5], ["TypeScript", 1.5, "ts"], ["Kotlin", 1], ["Lua", 1], ["R", 1], ["SQL", 1],
      ["Haskell", 0.5], ["Assembly", 0.5, "asm, assembly language"], ["BASIC", 0.3, "visual basic, vb"],
      ["Fortran", 0.4], ["COBOL", 0.4], ["Perl", 0.4], ["Lisp", 0.3, "common lisp"], ["Dart", 0.3],
      ["Julia", 0.3], ["Scala", 0.3], ["MATLAB", 0.3], ["Pascal", 0.2], ["Elixir", 0.2], ["Zig", 0.1],
      ["Prolog", 0.1], ["OCaml", 0.1], ["Erlang", 0.1], ["Clojure", 0.1], ["Scheme", 0.1], ["Ada", 0.1], ["Smalltalk", 0.05],
    ],
  },
  {
    text: "Name a logic gate",
    ignore: ["gate"],
    answers: [
      ["AND", 35], ["OR", 30], ["NOT", 15, "inverter"], ["XOR", 8, "exclusive or"], ["NAND", 6], ["NOR", 4],
      ["XNOR", 2, "exclusive nor"], ["Buffer", 0.5, "buf"], ["CNOT", 0.2, "controlled not"],
      ["Hadamard", 0.2], ["Toffoli", 0.2], ["Fredkin", 0.1],
    ],
  },
  {
    text: "Name a sorting algorithm",
    ignore: ["sort", "sorting", "algorithm"],
    answers: [
      ["Bubble sort", 30], ["Merge sort", 18, "mergesort"], ["Quicksort", 15, "quick sort, quick"],
      ["Insertion sort", 10], ["Selection sort", 9], ["Heapsort", 4, "heap sort, heap"], ["Bogosort", 2, "bogo, stupid sort"],
      ["Radix sort", 2], ["Counting sort", 1.5], ["Shell sort", 1], ["Bucket sort", 1], ["Timsort", 0.7, "tim"],
      ["Cocktail shaker sort", 0.3, "cocktail, shaker"], ["Gnome sort", 0.2], ["Comb sort", 0.2],
      ["Pancake sort", 0.2], ["Sleep sort", 0.2], ["Stalin sort", 0.2], ["Tree sort", 0.2], ["Cycle sort", 0.1],
      ["Bitonic sort", 0.1], ["Odd-even sort", 0.1, "odd even, brick"], ["Introsort", 0.1, "introspective"],
      ["Strand sort", 0.05],
    ],
  },
  {
    text: "Name a file extension",
    exact: true,
    answers: [
      [".txt", 15], [".exe", 10], [".jpg", 10, "jpeg"], [".png", 9], [".pdf", 9], [".mp3", 6], [".mp4", 6],
      [".docx", 5, "doc"], [".html", 4, "htm"], [".zip", 3], [".py", 3], [".gif", 3], [".js", 2], [".csv", 2],
      [".css", 1.5], [".java", 1], [".json", 1], [".wav", 1], [".mov", 1], [".pptx", 1, "ppt"], [".xlsx", 1, "xls"],
      [".svg", 0.7], [".cpp", 0.5], [".apk", 0.4], [".rar", 0.4], [".xml", 0.4], [".c", 0.3], [".iso", 0.3],
      [".dmg", 0.3], [".md", 0.3], [".webp", 0.3], [".bat", 0.3], [".dll", 0.3], [".bmp", 0.3], [".sh", 0.2],
      [".tar", 0.2], [".gz", 0.2], [".ico", 0.2], [".heic", 0.2], [".7z", 0.2], [".flac", 0.2], [".tiff", 0.1, "tif"],
      [".yaml", 0.1, "yml"], [".sql", 0.1],
    ],
  },
  {
    text: "Name a computer input device",
    answers: [
      ["Keyboard", 35], ["Mouse", 30], ["Microphone", 7, "mic"], ["Touchscreen", 6], ["Webcam", 5, "camera"],
      ["Trackpad", 4, "touchpad"], ["Scanner", 3], ["Game controller", 3, "controller, gamepad"], ["Stylus", 1.5, "pen"],
      ["Joystick", 1], ["Graphics tablet", 0.6, "drawing tablet, wacom"], ["Barcode scanner", 0.5],
      ["Trackball", 0.4], ["MIDI keyboard", 0.3], ["Fingerprint reader", 0.3, "fingerprint scanner"],
      ["Light pen", 0.2], ["VR controller", 0.2], ["Motion sensor", 0.2, "kinect"], ["Eye tracker", 0.1],
      ["Steering wheel", 0.1],
    ],
  },
  {
    text: "Name a computer output device",
    answers: [
      ["Monitor", 38, "screen, display"], ["Printer", 22], ["Speakers", 18, "speaker"],
      ["Headphones", 10, "headphone, earbuds, headset"], ["Projector", 5], ["VR headset", 1.5],
      ["3D printer", 1.5], ["Plotter", 0.5], ["Braille display", 0.3], ["LED", 0.3, "light"],
      ["Haptic motor", 0.2, "vibration motor, haptics"],
    ],
  },
  {
    text: "Name a social media platform",
    answers: [
      ["Instagram", 22, "insta, ig"], ["TikTok", 20], ["Snapchat", 12, "snap"], ["X", 10, "twitter"],
      ["Facebook", 8, "fb"], ["YouTube", 7], ["Reddit", 5], ["Discord", 4], ["Pinterest", 2], ["LinkedIn", 2],
      ["Threads", 1], ["BeReal", 1], ["Tumblr", 1], ["WhatsApp", 1], ["Twitch", 1], ["Bluesky", 0.7],
      ["Mastodon", 0.3], ["Myspace", 0.3], ["Vine", 0.3], ["Telegram", 0.3], ["WeChat", 0.3], ["Quora", 0.2],
      ["Lemon8", 0.2], ["Weibo", 0.1], ["Clubhouse", 0.1], ["Flickr", 0.1], ["Google+", 0.1, "google plus"],
      ["RedNote", 0.1, "xiaohongshu"],
    ],
  },
  {
    text: "Name a web browser",
    answers: [
      ["Chrome", 45, "google chrome"], ["Safari", 22], ["Firefox", 12, "mozilla"], ["Edge", 8, "microsoft edge"],
      ["Opera", 3, "opera gx"], ["Brave", 3], ["Internet Explorer", 2.5, "ie"], ["Arc", 1.5],
      ["DuckDuckGo", 0.5, "duck duck go"], ["Vivaldi", 0.4], ["Tor Browser", 0.4, "tor"], ["Chromium", 0.3],
      ["Netscape", 0.3, "netscape navigator"], ["Samsung Internet", 0.2], ["Zen", 0.1], ["Mosaic", 0.1],
      ["Lynx", 0.05],
    ],
  },
  {
    text: "Name an operating system",
    answers: [
      ["Windows", 32], ["macOS", 22, "mac os, mac, osx, os x"], ["Linux", 14], ["iOS", 10], ["Android", 10],
      ["Ubuntu", 2], ["ChromeOS", 2, "chrome os"], ["Unix", 1], ["MS-DOS", 0.7, "dos"], ["iPadOS", 0.5],
      ["Debian", 0.4], ["Arch Linux", 0.4, "arch"], ["Fedora", 0.3], ["watchOS", 0.2], ["Linux Mint", 0.2, "mint"],
      ["FreeBSD", 0.2, "bsd"], ["Kali Linux", 0.2, "kali"], ["Red Hat", 0.2, "rhel"], ["SteamOS", 0.2],
      ["Solaris", 0.1], ["HarmonyOS", 0.1], ["tvOS", 0.1], ["visionOS", 0.1], ["TempleOS", 0.1],
      ["Raspberry Pi OS", 0.1, "raspbian"], ["Haiku", 0.05],
    ],
  },
  {
    text: "Name a tech company",
    answers: [
      ["Apple", 25], ["Google", 18, "alphabet"], ["Microsoft", 15], ["Amazon", 9], ["Meta", 6],
      ["Samsung", 5], ["Nvidia", 4], ["Tesla", 3], ["Intel", 2], ["IBM", 1.5], ["OpenAI", 1.5], ["Netflix", 1],
      ["Sony", 1], ["Dell", 1], ["HP", 1, "hewlett packard"], ["AMD", 0.8], ["Oracle", 0.6], ["Adobe", 0.6],
      ["Nintendo", 0.5], ["Lenovo", 0.5], ["Spotify", 0.5], ["Cisco", 0.4], ["Uber", 0.4], ["Anthropic", 0.3],
      ["Salesforce", 0.3], ["Qualcomm", 0.3], ["Huawei", 0.3], ["ByteDance", 0.3], ["TSMC", 0.2], ["Valve", 0.2],
      ["Xiaomi", 0.2], ["ASUS", 0.2], ["Acer", 0.1], ["Logitech", 0.1], ["Dropbox", 0.1], ["Shopify", 0.1],
      ["Stripe", 0.1], ["Airbnb", 0.1], ["Palantir", 0.1],
    ],
  },
  {
    text: "Name a famous computer scientist",
    answers: [
      ["Alan Turing", 35, "turing"], ["Ada Lovelace", 18, "lovelace, ada"], ["Grace Hopper", 10, "hopper"],
      ["Bill Gates", 7, "gates"], ["Steve Jobs", 4, "jobs"], ["Tim Berners-Lee", 4, "berners lee"],
      ["Charles Babbage", 3, "babbage"], ["Linus Torvalds", 2, "torvalds"], ["John von Neumann", 2, "von neumann"],
      ["Margaret Hamilton", 1.5], ["Steve Wozniak", 1.5, "wozniak, woz"], ["Mark Zuckerberg", 1.5, "zuckerberg"],
      ["Dennis Ritchie", 1, "ritchie"], ["Donald Knuth", 1, "knuth"], ["Edsger Dijkstra", 1, "dijkstra"],
      ["Katherine Johnson", 1], ["Claude Shannon", 0.8, "shannon"], ["George Boole", 0.6, "boole"],
      ["Hedy Lamarr", 0.5, "lamarr"], ["Ken Thompson", 0.4], ["John McCarthy", 0.4, "mccarthy"],
      ["Guido van Rossum", 0.4, "van rossum"], ["Vint Cerf", 0.3, "cerf"], ["Larry Page", 0.3],
      ["Barbara Liskov", 0.2, "liskov"], ["Bjarne Stroustrup", 0.2, "stroustrup"], ["James Gosling", 0.2, "gosling"],
      ["Sergey Brin", 0.2, "brin"], ["Geoffrey Hinton", 0.2, "hinton"], ["Richard Stallman", 0.2, "stallman"],
      ["Dorothy Vaughan", 0.2], ["Frances Allen", 0.1, "fran allen"], ["Radia Perlman", 0.1, "perlman"],
      ["Brendan Eich", 0.1, "eich"], ["Yann LeCun", 0.1, "lecun"], ["Fei-Fei Li", 0.1], ["Annie Easley", 0.1],
      ["Alonzo Church", 0.1], ["Shafi Goldwasser", 0.05, "goldwasser"],
    ],
  },
  {
    text: "Name an internet protocol",
    exact: true,
    answers: [
      ["HTTP", 30], ["HTTPS", 18], ["TCP", 12], ["IP", 10, "internet protocol"], ["FTP", 5], ["UDP", 5],
      ["DNS", 5], ["SMTP", 3], ["SSH", 2], ["DHCP", 2], ["TLS", 1.5, "ssl"], ["IMAP", 0.8], ["POP3", 0.6, "pop"],
      ["IPv6", 0.5], ["IPv4", 0.5], ["ICMP", 0.4], ["ARP", 0.3], ["BGP", 0.3], ["SFTP", 0.3], ["Telnet", 0.3],
      ["NTP", 0.2], ["QUIC", 0.2], ["WebSocket", 0.2, "websockets"], ["SNMP", 0.1], ["LDAP", 0.1], ["RTP", 0.1],
      ["MQTT", 0.1], ["IRC", 0.1], ["SMB", 0.1], ["RDP", 0.1], ["Gopher", 0.05], ["XMPP", 0.05],
    ],
  },
  {
    text: "Name a data type",
    answers: [
      ["Integer", 28, "int"], ["String", 25, "str"], ["Boolean", 15, "bool"], ["Float", 10], ["Double", 5],
      ["Char", 4, "character"], ["Array", 3], ["List", 3], ["Dictionary", 1, "dict, map, hashmap"], ["Long", 1],
      ["Object", 0.8], ["Byte", 0.6], ["Tuple", 0.6], ["Short", 0.5], ["Set", 0.4], ["Null", 0.4, "none, nil"],
      ["Undefined", 0.2], ["Void", 0.2], ["Decimal", 0.2], ["BigInt", 0.1, "big integer"], ["Enum", 0.1],
      ["Pointer", 0.1], ["Unsigned int", 0.1, "uint"], ["Symbol", 0.05], ["Complex", 0.05],
    ],
  },
  {
    text: "Name a part inside a computer",
    answers: [
      ["CPU", 22, "processor, central processing unit"], ["RAM", 15, "memory"], ["GPU", 12, "graphics card, video card"],
      ["Motherboard", 10], ["Hard drive", 6, "hdd, hard disk"], ["SSD", 6, "solid state drive"],
      ["Power supply", 5, "psu"], ["Fan", 3, "cooling fan"], ["Case", 1.5, "tower, chassis"], ["Heat sink", 1, "heatsink"],
      ["Network card", 0.4, "nic, wifi card"], ["Sound card", 0.4], ["Thermal paste", 0.4], ["Transistor", 0.4],
      ["BIOS chip", 0.3, "bios"], ["CMOS battery", 0.3], ["Cache", 0.3], ["ALU", 0.3, "arithmetic logic unit"],
      ["Optical drive", 0.3, "cd drive, dvd drive"], ["Register", 0.2], ["Capacitor", 0.1], ["Bus", 0.1],
    ],
  },
  {
    text: "Name a cybersecurity threat",
    answers: [
      ["Virus", 25], ["Phishing", 18], ["Malware", 12], ["Ransomware", 9], ["Trojan", 7, "trojan horse"],
      ["Worm", 5], ["Spyware", 4], ["DDoS", 4, "ddos attack, denial of service, dos"], ["Hacker", 2, "hacking"],
      ["Keylogger", 2], ["Adware", 2], ["Man-in-the-middle", 1, "mitm"], ["SQL injection", 1],
      ["Brute force", 1, "brute force attack"], ["Social engineering", 1], ["Rootkit", 0.8], ["Botnet", 0.6],
      ["Identity theft", 0.5], ["Zero-day", 0.4, "zero day, 0day"], ["Spoofing", 0.4], ["Data breach", 0.4],
      ["Cross-site scripting", 0.3, "xss"], ["Spear phishing", 0.3], ["Backdoor", 0.3], ["Smishing", 0.2],
      ["Vishing", 0.2], ["Password cracking", 0.2], ["Deepfake", 0.2], ["Pharming", 0.1], ["Cryptojacking", 0.1],
      ["Scareware", 0.1], ["Clickjacking", 0.1], ["Session hijacking", 0.1], ["Logic bomb", 0.1],
      ["Shoulder surfing", 0.1], ["Insider threat", 0.1],
    ],
  },
  {
    text: "Name a unit of digital storage",
    answers: [
      ["Gigabyte", 22, "gb"], ["Byte", 18], ["Megabyte", 15, "mb"], ["Kilobyte", 12, "kb"], ["Terabyte", 12, "tb"],
      ["Bit", 8], ["Petabyte", 5, "pb"], ["Exabyte", 2, "eb"], ["Nibble", 1.5, "nybble"], ["Zettabyte", 1, "zb"],
      ["Yottabyte", 1, "yb"], ["Kibibyte", 0.3, "kib"], ["Mebibyte", 0.3, "mib"], ["Gibibyte", 0.3, "gib"],
      ["Word", 0.2], ["Megabit", 0.2, "mbit"], ["Kilobit", 0.1], ["Brontobyte", 0.1], ["Ronnabyte", 0.1],
      ["Quettabyte", 0.1],
    ],
  },
  {
    text: "Name a number system (base)",
    answers: [
      ["Binary", 40, "base 2"], ["Decimal", 25, "base 10"], ["Hexadecimal", 20, "hex, base 16"],
      ["Octal", 8, "base 8"], ["Base64", 2], ["Ternary", 1, "base 3, trinary"], ["Base32", 0.5],
      ["Duodecimal", 0.3, "base 12, dozenal"], ["Unary", 0.3, "base 1"], ["Sexagesimal", 0.2, "base 60"],
      ["Vigesimal", 0.1, "base 20"], ["Balanced ternary", 0.05],
    ],
  },
  {
    text: "Name a video game console",
    answers: [
      ["PlayStation", 25, "ps, ps5, ps4, ps3, ps2, ps1, playstation 5, playstation 4"],
      ["Nintendo Switch", 20, "switch, switch 2"], ["Xbox", 18, "xbox one, xbox 360, xbox series x"], ["Wii", 6],
      ["Game Boy", 4, "gameboy"], ["Nintendo DS", 3, "ds, 3ds"], ["NES", 2, "nintendo entertainment system"],
      ["SNES", 1.5, "super nintendo"], ["Nintendo 64", 1.5, "n64"], ["Steam Deck", 1.5], ["GameCube", 1],
      ["PSP", 1, "playstation portable"], ["Atari 2600", 0.8, "atari"], ["Sega Genesis", 0.6, "genesis, mega drive"],
      ["Wii U", 0.5], ["Game Boy Advance", 0.5, "gba"], ["Dreamcast", 0.4], ["Meta Quest", 0.3, "oculus, quest"],
      ["PS Vita", 0.2, "vita"], ["Virtual Boy", 0.1], ["Sega Saturn", 0.1, "saturn"], ["Neo Geo", 0.1],
      ["Ouya", 0.1], ["ColecoVision", 0.05],
    ],
  },
  {
    text: "Name a key on a keyboard",
    ignore: ["key"],
    answers: [
      ["Enter", 15, "return"], ["Space", 14, "spacebar"], ["Shift", 10], ["Backspace", 6], ["Escape", 6, "esc"],
      ["Tab", 5], ["Control", 5, "ctrl"], ["Caps Lock", 4, "caps"], ["Letter key", 3, "a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p, q, r, s, t, u, v, w, x, y, z"],
      ["Alt", 3, "option"], ["Delete", 3, "del"], ["Command", 2, "cmd"], ["Windows key", 1, "windows, win, super"],
      ["Fn", 1, "function"], ["Arrow keys", 1, "arrow, up arrow, down arrow, left arrow, right arrow"],
      ["F keys", 0.5, "f1, f2, f3, f4, f5, f6, f7, f8, f9, f10, f11, f12"], ["Home", 0.3], ["End", 0.3],
      ["Print Screen", 0.3, "prtsc, prtscn"], ["Page Up", 0.2, "pgup"], ["Page Down", 0.2, "pgdn"],
      ["Insert", 0.2, "ins"], ["Num Lock", 0.2], ["Scroll Lock", 0.1], ["Pause", 0.1, "break"], ["Menu", 0.05],
    ],
  },
  {
    text: "Name a search engine",
    answers: [
      ["Google", 50], ["Bing", 15], ["Yahoo", 10], ["DuckDuckGo", 8, "ddg, duck duck go"], ["Baidu", 2],
      ["Yandex", 2], ["Ecosia", 2], ["Ask Jeeves", 1, "ask, ask.com"], ["Brave Search", 1, "brave"],
      ["Startpage", 0.5], ["AOL", 0.5], ["Perplexity", 0.5], ["AltaVista", 0.4], ["Kagi", 0.3], ["Naver", 0.3],
      ["Lycos", 0.2], ["Wolfram Alpha", 0.2, "wolframalpha"], ["Excite", 0.1], ["Qwant", 0.1], ["Dogpile", 0.1],
      ["SearXNG", 0.05, "searx"], ["Mojeek", 0.05], ["Archie", 0.05],
    ],
  },
  {
    text: "Name a Python keyword",
    exact: true,
    answers: [
      ["if", 18], ["for", 15], ["while", 10], ["def", 10], ["else", 6], ["return", 6], ["import", 6], ["elif", 5],
      ["in", 3], ["class", 3], ["and", 2], ["or", 2], ["not", 2], ["True", 2], ["False", 2], ["break", 1.5],
      ["None", 1], ["continue", 1], ["pass", 1], ["try", 1], ["except", 1], ["with", 0.5], ["as", 0.5],
      ["lambda", 0.5], ["from", 0.5], ["global", 0.3], ["yield", 0.3], ["raise", 0.3], ["is", 0.3],
      ["assert", 0.2], ["del", 0.2], ["finally", 0.2], ["nonlocal", 0.1], ["async", 0.1], ["await", 0.1],
    ],
  },
  {
    text: "Name a type of network",
    ignore: ["network"],
    answers: [
      ["LAN", 22, "local area network"], ["WAN", 18, "wide area network"], ["Internet", 15],
      ["Wi-Fi", 8, "wifi, wireless"], ["PAN", 4, "personal area network"], ["MAN", 4, "metropolitan area network"],
      ["WLAN", 3], ["VPN", 3, "virtual private network"], ["Intranet", 3], ["Bluetooth", 2], ["Ethernet", 2],
      ["Cellular", 2, "mobile, 4g, 5g, lte"], ["Peer-to-peer", 1.5, "p2p"], ["SAN", 1, "storage area network"],
      ["Mesh", 1], ["Extranet", 0.5], ["CAN", 0.5, "campus area network"], ["Satellite", 0.5, "starlink"],
      ["ARPANET", 0.5], ["Star", 0.5], ["Ring", 0.4], ["Ad hoc", 0.3], ["Bus", 0.3], ["Zigbee", 0.1],
      ["Tor", 0.1], ["LoRaWAN", 0.05],
    ],
  },
  {
    text: "Name an AI chatbot or assistant",
    answers: [
      ["ChatGPT", 35, "chat gpt, gpt"], ["Gemini", 10, "bard, google gemini"], ["Claude", 8],
      ["Copilot", 8, "github copilot, microsoft copilot, bing chat"], ["Siri", 6], ["Alexa", 5], ["Grok", 3],
      ["Meta AI", 2], ["Perplexity", 2], ["DeepSeek", 2], ["Google Assistant", 1.5], ["Character.AI", 1, "character ai, c.ai"],
      ["Cortana", 0.8], ["Llama", 0.6], ["My AI", 0.5, "snapchat my ai"], ["Mistral", 0.4, "le chat"],
      ["Watson", 0.4, "ibm watson"], ["Quillbot", 0.3], ["ELIZA", 0.3], ["Bixby", 0.2], ["Khanmigo", 0.2],
      ["Replika", 0.1], ["Pi", 0.05],
    ],
  },
  {
    text: "Name a famous early computer",
    answers: [
      ["ENIAC", 30], ["Analytical Engine", 10], ["Macintosh", 8, "mac"], ["IBM PC", 7, "ibm 5150"],
      ["Difference Engine", 6], ["Apple I", 5, "apple 1"], ["Colossus", 5], ["Enigma machine", 4, "enigma"],
      ["UNIVAC", 4], ["Commodore 64", 4, "c64"], ["Deep Blue", 4], ["Turing machine", 3], ["Altair 8800", 2, "altair"],
      ["Apple II", 1.5, "apple 2"], ["Harvard Mark I", 1, "mark i, mark 1"], ["EDVAC", 1], ["Z3", 0.5, "zuse z3"],
      ["Cray-1", 0.5, "cray"], ["Xerox Alto", 0.4, "alto"], ["Atanasoff-Berry Computer", 0.3, "abc"],
      ["Manchester Baby", 0.3, "ssem"], ["TRS-80", 0.3], ["ZX Spectrum", 0.3], ["Antikythera mechanism", 0.3, "antikythera"],
      ["PDP-11", 0.2], ["IBM System/360", 0.2, "system 360"], ["Amiga", 0.2], ["BBC Micro", 0.1], ["Osborne 1", 0.05],
    ],
  },
  {
    text: "Name an HTML tag",
    exact: true,
    answers: [
      ["div", 18], ["p", 12, "paragraph"], ["img", 8, "image"], ["h1", 8, "heading"], ["a", 6, "anchor"],
      ["body", 6], ["html", 5], ["head", 4], ["span", 4], ["button", 4], ["ul", 2], ["li", 2], ["table", 2],
      ["form", 2], ["input", 2], ["script", 2], ["title", 2], ["br", 1.5], ["style", 1.5], ["ol", 1], ["meta", 1],
      ["link", 0.8], ["header", 0.6], ["footer", 0.6], ["nav", 0.6], ["h2", 0.5], ["section", 0.5], ["video", 0.5],
      ["main", 0.4], ["canvas", 0.4], ["iframe", 0.4], ["strong", 0.4, "b, bold"], ["audio", 0.3], ["textarea", 0.3],
      ["select", 0.3], ["label", 0.3], ["hr", 0.3], ["em", 0.2, "i, italic"], ["tr", 0.2], ["td", 0.2], ["svg", 0.2],
      ["article", 0.2], ["code", 0.2], ["h3", 0.2], ["aside", 0.1], ["pre", 0.1], ["blockquote", 0.1], ["marquee", 0.1],
    ],
  },
  {
    text: "Name a password people really shouldn’t use",
    exact: true,
    answers: [
      ["password", 25, "password1"], ["123456", 22], ["123456789", 8], ["qwerty", 8], ["12345", 5],
      ["12345678", 4], ["111111", 3], ["abc123", 3], ["admin", 3], ["iloveyou", 2], ["letmein", 2], ["1234", 2],
      ["welcome", 1.5], ["password123", 1.5], ["monkey", 1], ["dragon", 1], ["football", 1], ["000000", 1],
      ["sunshine", 0.5], ["princess", 0.5], ["baseball", 0.5], ["master", 0.4], ["shadow", 0.4], ["hello", 0.4],
      ["trustno1", 0.3], ["superman", 0.3], ["qwertyuiop", 0.3], ["654321", 0.3], ["p@ssw0rd", 0.3, "passw0rd"],
      ["1q2w3e4r", 0.2], ["asdfghjkl", 0.2, "asdf"], ["starwars", 0.2], ["zaq12wsx", 0.1],
    ],
  },
  {
    text: "Name a kind of coding error",
    ignore: ["error", "exception"],
    answers: [
      ["Syntax error", 30], ["Runtime error", 12], ["Logic error", 12, "logical"], ["Infinite loop", 8],
      ["Off-by-one error", 5, "off by one, obo"], ["Null pointer", 4, "nullpointer, npe, null reference"],
      ["Stack overflow", 4, "stackoverflow"], ["Index out of bounds", 4, "index, indexerror, out of bounds, array index out of bounds"],
      ["Divide by zero", 4, "division by zero, zerodivisionerror, zerodivision"], ["Type error", 3, "typeerror"],
      ["Segmentation fault", 2, "segfault, seg fault"], ["Memory leak", 2], ["Name error", 1, "nameerror, undefined variable"],
      ["Integer overflow", 1, "overflow"], ["Race condition", 1], ["Compile error", 1, "compilation, compiler"],
      ["Indentation error", 1, "indentation, indentationerror"], ["404", 1, "404 not found, not found"],
      ["Deadlock", 0.6], ["Key error", 0.5, "keyerror"], ["Rounding error", 0.5, "floating point"],
      ["File not found", 0.5, "filenotfounderror, filenotfound"], ["Blue screen of death", 0.5, "bsod, blue screen"],
      ["Typo", 0.5], ["Missing semicolon", 0.5, "semicolon"], ["Buffer overflow", 0.4], ["Y2K bug", 0.3, "y2k"],
      ["Kernel panic", 0.2], ["Heisenbug", 0.1],
    ],
  },
  {
    text: "Name a search algorithm",
    ignore: ["search", "algorithm"],
    answers: [
      ["Binary search", 40], ["Linear search", 30, "sequential"], ["Breadth-first search", 6, "bfs, breadth first"],
      ["Depth-first search", 6, "dfs, depth first"], ["A*", 3, "a star, astar"], ["Dijkstra’s algorithm", 3, "dijkstra, dijkstras"],
      ["Jump search", 1], ["Interpolation search", 0.6], ["Exponential search", 0.4], ["Ternary search", 0.4],
      ["Hash lookup", 0.4, "hashing, hash table"], ["Minimax", 0.3], ["Best-first search", 0.3, "best first, greedy"],
      ["Bellman-Ford", 0.3, "bellman ford"], ["Fibonacci search", 0.2], ["Bidirectional search", 0.2],
      ["Monte Carlo tree search", 0.2, "mcts"], ["Iterative deepening", 0.2, "iddfs"], ["Beam search", 0.2],
      ["Grover’s algorithm", 0.1, "grover, grovers"], ["Uniform-cost search", 0.1, "uniform cost, ucs"],
      ["Floyd-Warshall", 0.1, "floyd warshall"],
    ],
  },
  {
    text: "Name a streaming service",
    answers: [
      ["Netflix", 35], ["Disney+", 12, "disney plus, disney"], ["Hulu", 10], ["YouTube", 6], ["Spotify", 6],
      ["Prime Video", 6, "amazon prime, prime, amazon prime video"], ["Max", 5, "hbo max, hbo"], ["Twitch", 3],
      ["Apple TV+", 2, "apple tv, apple tv plus"], ["Peacock", 2], ["Paramount+", 2, "paramount plus, paramount"],
      ["Crunchyroll", 2], ["Apple Music", 1.5], ["Tubi", 1], ["Pandora", 0.5], ["SoundCloud", 0.5], ["Pluto TV", 0.5, "pluto"],
      ["Kick", 0.3], ["YouTube TV", 0.3], ["Funimation", 0.2], ["Showtime", 0.2], ["Sling TV", 0.2, "sling"],
      ["Tidal", 0.2], ["Vimeo", 0.2], ["Crackle", 0.1], ["Fubo", 0.1], ["Mubi", 0.1], ["Deezer", 0.1],
      ["Kanopy", 0.1], ["Audible", 0.1], ["Criterion Channel", 0.05, "criterion"],
    ],
  },
  {
    text: "Name a git command",
    ignore: ["git"],
    answers: [
      ["commit", 20], ["push", 18], ["pull", 12], ["add", 10], ["clone", 8], ["status", 6], ["merge", 5],
      ["checkout", 4], ["branch", 4], ["init", 3], ["log", 2], ["diff", 2], ["fetch", 1.5], ["rebase", 1.5],
      ["stash", 1], ["reset", 1], ["revert", 0.5], ["switch", 0.5], ["remote", 0.5], ["blame", 0.4], ["config", 0.4],
      ["restore", 0.3], ["tag", 0.3], ["cherry-pick", 0.3, "cherry pick"], ["rm", 0.3], ["show", 0.2], ["clean", 0.2],
      ["bisect", 0.1], ["mv", 0.1], ["reflog", 0.1], ["grep", 0.1], ["worktree", 0.05], ["submodule", 0.05],
    ],
  },
  {
    text: "Name a three-letter tech acronym",
    exact: true,
    answers: [
      ["CPU", 15], ["RAM", 10], ["USB", 10], ["GPU", 8], ["URL", 6], ["SSD", 4], ["ROM", 3], ["VPN", 3], ["API", 3],
      ["PDF", 3], ["HDD", 2], ["LAN", 2], ["DNS", 2], ["CSS", 2], ["GIF", 2], ["SQL", 1.5], ["GPS", 1.5], ["WAN", 1],
      ["ISP", 1], ["LED", 1], ["LCD", 1], ["GUI", 1], ["IoT", 1], ["JPG", 1], ["PNG", 1], ["WWW", 0.8], ["IDE", 0.6],
      ["FAQ", 0.5], ["ALU", 0.5], ["TCP", 0.5], ["DVD", 0.5], ["CLI", 0.4], ["OOP", 0.4], ["NFC", 0.4], ["RGB", 0.4],
      ["XML", 0.3], ["PHP", 0.3], ["SIM", 0.3], ["MAC", 0.3], ["DOS", 0.3], ["FTP", 0.3], ["SSH", 0.3], ["SSL", 0.2],
      ["SDK", 0.2], ["CDN", 0.2], ["UDP", 0.2], ["CMS", 0.1], ["DDR", 0.1], ["NAS", 0.1], ["JVM", 0.1], ["PCB", 0.1],
      ["PSU", 0.1], ["BSD", 0.1], ["ISA", 0.05],
    ],
  },
  {
    text: "Name a smartphone brand",
    answers: [
      ["Apple", 35, "iphone"], ["Samsung", 30, "galaxy"], ["Google", 8, "pixel"], ["Motorola", 4, "moto"],
      ["OnePlus", 3, "one plus"], ["Xiaomi", 2], ["Huawei", 2], ["Nokia", 2], ["LG", 1.5], ["BlackBerry", 1.5],
      ["Sony", 1, "xperia"], ["Oppo", 0.8], ["Nothing", 0.6, "nothing phone"], ["Vivo", 0.5], ["HTC", 0.5],
      ["ASUS", 0.3, "rog phone"], ["Honor", 0.3], ["Fairphone", 0.2], ["Realme", 0.2], ["ZTE", 0.2], ["TCL", 0.2],
      ["Alcatel", 0.2], ["Palm", 0.2], ["Kyocera", 0.1], ["Light Phone", 0.05],
    ],
  },
  {
    text: "Name a top-level domain (like .com)",
    exact: true,
    answers: [
      [".com", 45], [".org", 15], [".net", 10], [".edu", 7], [".gov", 6], [".io", 3], [".co", 2], [".us", 1.5],
      [".uk", 1, "co.uk"], [".ai", 1], [".dev", 0.6], [".info", 0.6], [".app", 0.5], [".ca", 0.5], [".tv", 0.4],
      [".me", 0.4], [".mil", 0.4], [".de", 0.3], [".jp", 0.3], [".cn", 0.3], [".xyz", 0.3], [".gg", 0.3], [".biz", 0.3],
      [".fr", 0.2], [".au", 0.2], [".in", 0.2], [".ru", 0.2], [".br", 0.1], [".tk", 0.1], [".ly", 0.1], [".fm", 0.1],
      [".zip", 0.05], [".museum", 0.05], [".aero", 0.02],
    ],
  },
  {
    text: "Name a messaging app",
    answers: [
      ["iMessage", 20, "messages, imessages, texts"], ["WhatsApp", 18], ["Discord", 12], ["Snapchat", 10, "snap"],
      ["Messenger", 8, "facebook messenger"], ["Instagram DMs", 5, "instagram, ig, insta"], ["Telegram", 4],
      ["Signal", 3], ["Slack", 3], ["Microsoft Teams", 2, "teams"], ["WeChat", 2], ["GroupMe", 2], ["Line", 1],
      ["Skype", 1], ["Kik", 0.7], ["Viber", 0.5], ["Google Chat", 0.5, "hangouts, google hangouts"],
      ["Google Messages", 0.5, "android messages"], ["KakaoTalk", 0.4, "kakao"], ["AIM", 0.3, "aol instant messenger"],
      ["Remind", 0.3], ["MSN Messenger", 0.2, "msn"], ["ICQ", 0.1], ["Element", 0.1, "matrix"], ["BBM", 0.1],
      ["Threema", 0.05],
    ],
  },
  {
    text: "Name a data structure",
    answers: [
      ["Array", 28], ["Linked list", 12, "linkedlist"], ["Stack", 12], ["Queue", 10], ["Tree", 6, "binary tree"],
      ["Hash table", 6, "hash map, hashmap, dictionary, dict, map"], ["Graph", 5], ["List", 5], ["Heap", 3],
      ["Binary search tree", 2, "bst"], ["Set", 2], ["Tuple", 1], ["Priority queue", 1], ["Deque", 0.5, "double ended queue"],
      ["Trie", 0.5, "prefix tree"], ["Matrix", 0.5, "2d array"], ["String", 0.5], ["Object", 0.4], ["Vector", 0.4],
      ["Struct", 0.2, "record"], ["Red-black tree", 0.2, "red black tree"], ["AVL tree", 0.2], ["B-tree", 0.2],
      ["Bloom filter", 0.1], ["Skip list", 0.1], ["Circular buffer", 0.1, "ring buffer"],
      ["Union-find", 0.05, "disjoint set"], ["Segment tree", 0.05],
    ],
  },
  {
    text: "Name a code editor or IDE",
    answers: [
      ["VS Code", 28, "visual studio code, vscode"], ["Notepad", 10], ["Visual Studio", 6], ["Replit", 5, "repl.it, repl"],
      ["IntelliJ", 4, "intellij idea"], ["Sublime Text", 3, "sublime"], ["Vim", 3, "vi"], ["Eclipse", 3], ["PyCharm", 3],
      ["Notepad++", 3, "notepad plus plus"], ["Xcode", 3], ["App Lab", 2, "code.org, code.org app lab"], ["Atom", 2],
      ["Cursor", 2], ["Android Studio", 2], ["Jupyter", 2, "jupyter notebook"], ["Emacs", 1], ["Neovim", 1, "nvim"],
      ["TextEdit", 1], ["IDLE", 1], ["CodeHS", 1], ["BlueJ", 0.5], ["Nano", 0.5], ["NetBeans", 0.4], ["Thonny", 0.3],
      ["WebStorm", 0.3], ["CodePen", 0.3], ["Arduino IDE", 0.3, "arduino"], ["Zed", 0.2], ["Brackets", 0.2],
      ["Dreamweaver", 0.2], ["Spyder", 0.2], ["RStudio", 0.2], ["MakeCode", 0.2], ["Glitch", 0.1], ["Fleet", 0.05],
    ],
  },
  {
    text: "Name a type of computer",
    ignore: ["computer"],
    answers: [
      ["Laptop", 30], ["Desktop", 25], ["Tablet", 10], ["Smartphone", 8, "phone"], ["Chromebook", 5],
      ["Supercomputer", 4, "super"], ["Server", 4], ["Mainframe", 2], ["Quantum computer", 2, "quantum"],
      ["Gaming PC", 1], ["Mac", 1, "macbook, imac"], ["Raspberry Pi", 1], ["Embedded system", 1, "embedded"],
      ["All-in-one", 1, "aio"], ["Workstation", 0.5], ["Personal computer", 0.5, "pc"], ["Smartwatch", 0.5],
      ["Microcontroller", 0.4, "arduino"], ["Netbook", 0.3], ["2-in-1", 0.3, "two in one, convertible"],
      ["Calculator", 0.3], ["Game console", 0.3, "console"], ["Minicomputer", 0.2, "mini"], ["Analog computer", 0.1, "analog"],
      ["Thin client", 0.1],
    ],
  },
  {
    text: "Name a compression format",
    answers: [
      ["ZIP", 35], ["RAR", 10], ["JPEG", 10, "jpg"], ["MP3", 8], ["7z", 5, "7zip, 7-zip"], ["GZIP", 4, "gz"],
      ["PNG", 4], ["TAR", 3], ["MP4", 3], ["Huffman coding", 1, "huffman"], ["Run-length encoding", 1, "rle, run length"],
      ["H.264", 1, "h264, avc"], ["WebP", 1], ["FLAC", 1], ["GIF", 1], ["HEVC", 0.5, "h265, h.265"], ["LZW", 0.5],
      ["AAC", 0.5], ["LZ77", 0.3], ["DEFLATE", 0.3], ["bzip2", 0.3, "bz2"], ["xz", 0.2], ["Brotli", 0.2],
      ["Zstandard", 0.2, "zstd"], ["Opus", 0.2], ["LZMA", 0.2], ["AVIF", 0.1],
    ],
  },
  {
    text: "Name an Apple product",
    answers: [
      ["iPhone", 35], ["MacBook", 15, "macbook pro, macbook air"], ["iPad", 15], ["AirPods", 10],
      ["Apple Watch", 8, "watch"], ["iMac", 4], ["iPod", 3, "ipod touch, ipod nano"], ["Apple TV", 2],
      ["Vision Pro", 2, "apple vision pro"], ["AirTag", 1.5], ["Mac mini", 1], ["HomePod", 1], ["Apple Pencil", 1, "pencil"],
      ["Mac Pro", 0.5], ["Magic Mouse", 0.5], ["Mac Studio", 0.3], ["Magic Keyboard", 0.3], ["iCloud", 0.3],
      ["Apple II", 0.2], ["MagSafe", 0.2], ["Apple Card", 0.2], ["Newton", 0.1], ["Lisa", 0.1], ["iBook", 0.1],
      ["Studio Display", 0.1], ["AirPort", 0.1], ["eMac", 0.05], ["Pippin", 0.02],
    ],
  },
];
