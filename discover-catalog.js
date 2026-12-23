import { assets, breezeIcon } from './discover-assets.js';
export const categories = [
 ['Accessibility','preferences-desktop-accessibility','Magnification,Mouse tools'],
 ['Accessories','applications-utilities','Utilities,Archives'],
 ['Developer Tools','applications-development','Editors,Development environments'],
 ['Education','applications-education','Learning,Geography'],
 ['Games','applications-games','Card games,Puzzles,World building'],
 ['Graphics','applications-graphics','Painting and Editing,Vector graphics,Viewers'],
 ['Internet','applications-internet','Web browsers,Email'],
 ['Multimedia','applications-multimedia','Audio,Video'],
 ['Office','applications-office','Documents,Office suites'],
 ['Science and Engineering','applications-science','Astronomy,Mathematics'],
 ['System Settings','preferences-system','System tools,Storage'],
 ['Application Addons','applications-other','Kate,Krita,Konsole'],
 ['Plasma Addons','plasma','Widgets,Desktop themes,Plasma styles,Wallpapers,Icons,Cursors,Window decorations']
].map(([name,icon,children])=>({name,icon:icon==='preferences-desktop-accessibility'?'assets/breeze/settings/'+icon+'.svg':breezeIcon(icon),children:children.split(',')}));
// Descriptive catalog data and version/size/rating fixtures are demonstration data, not a remote feed.
const rows = [
 ['kolourpaint','KolourPaint','Paint Program','Graphics','Painting and Editing','KDE','25.04.3',7,4.7,378,'paint drawing raster image editor','kolourpaint'],
 ['gwenview','Gwenview','Image Viewer','Graphics','Viewers','KDE','25.04.3',6,4.6,287,'image viewer photo pictures browse','gwenview'],
 ['krita','Krita','Digital Painting, Creative Freedom','Graphics','Painting and Editing','Krita Foundation','5.2.9',148,4.8,645,'paint drawing illustration animation brushes','krita'],
 ['gcompris','GCompris','Educational activities for children','Education','Learning','KDE','26.2',52,4.8,144,'learning children school games letters maths chess clock water cycle gcompris','gcompris'],
 ['kpat','KPatience','Solitaire card game','Games','Card games','KDE','25.04.3',23,4.6,78,'cards solitaire patience'],
 ['kdenlive','Kdenlive','Video Editor','Multimedia','Video','KDE','25.04.3',103,4.7,807,'video film editing timeline effects','kdenlive'],
 ['dolphin','Dolphin','File Manager','Accessories','Utilities','KDE','25.04.3',12,4.8,319,'files folders storage system','dolphin'],
 ['kate','Kate','Advanced Text Editor','Developer Tools','Editors','KDE','25.04.3',18,4.8,412,'code text programming syntax git'],
 ['okular','Okular','Universal Document Viewer','Office','Documents','KDE','25.04.3',19,4.8,502,'pdf document ebook annotation'],
 ['kcalc','KCalc','Scientific Calculator','Accessories','Utilities','KDE','25.04.3',2,4.5,125,'math calculator science','kcalc'],
 ['konsole','Konsole','Terminal Emulator','System Settings','System tools','KDE','25.04.3',8,4.8,349,'shell bash terminal command','konsole'],
 ['firefox','Firefox','Fast, private web browser','Internet','Web browsers','Mozilla','140.0',91,4.7,1248,'browser web internet mozilla','browser'],
 ['vlc','VLC','Play almost any video or audio file','Multimedia','Video','VideoLAN','3.0.21',42,4.8,976,'video audio media player dvd'],
 ['gimp','GIMP','Create and edit images and photographs','Graphics','Painting and Editing','The GIMP Development Team','3.0.4',126,4.6,704,'paint photo graphics raster retouch'],
 ['inkscape','Inkscape','Draw freely with a vector graphics editor','Graphics','Vector graphics','Inkscape Project','1.4.2',94,4.7,564,'drawing vector svg illustration'],
 ['libreoffice','LibreOffice','A powerful, free office suite','Office','Office suites','The Document Foundation','25.2.4',284,4.6,1130,'writer spreadsheet presentation documents'],
 ['calligra','Calligra','Office and graphics suite','Office','Office suites','KDE','4.0.1',85,4.1,82,'words sheets stage documents'],
 ['chromium','Chromium','Open source web browser','Internet','Web browsers','The Chromium Authors','138.0',132,4.3,364,'browser web internet','', 'flathub'],
 ['thunderbird','Thunderbird','Manage your email, calendars and contacts','Internet','Email','Mozilla','140.0',99,4.6,491,'mail email calendar messages'],
 ['audacity','Audacity','Record and edit audio','Multimedia','Audio','Audacity Team','3.7.3',43,4.6,421,'sound recording audio music waveform'],
 ['elisa','Elisa','A simple music player','Multimedia','Audio','KDE','25.04.3',14,4.5,183,'music audio album player'],
 ['kstars','KStars','Desktop Planetarium','Science and Engineering','Astronomy','KDE','3.7.7',110,4.7,157,'education astronomy stars telescope sky'],
 ['marble','Marble','Virtual Globe','Education','Geography','KDE','25.04.3',32,4.5,136,'map geography earth atlas science'],
 ['kmines','KMines','Minesweeper-like game','Games','Puzzles','KDE','25.04.3',3,4.4,96,'mines minesweeper board','kmines'],
 ['ksudoku','KDE Sudoku','Sudoku puzzle game','Games','Puzzles','KDE','25.04.3',11,4.4,91,'sudoku numbers puzzle'],
 ['minetest','Luanti (Minetest)','An open source voxel game platform','Games','World building','Luanti Contributors','5.12.0',28,4.5,312,'minetest blocks building worlds','', 'flathub'],
 ['ark','Ark','Archiving Tool','Accessories','Archives','KDE','25.04.3',5,4.5,117,'zip tar archive compress'],
 ['kcharselect','KCharSelect','Character Selector','Accessories','Utilities','KDE','25.04.3',2,4.4,38,'unicode symbols characters'],
 ['kmag','KMag','Screen Magnifier','Accessibility','Magnification','KDE','25.04.3',3,4.4,32,'zoom accessibility screen visual'],
 ['kmousetool','KMouseTool','Automatic mouse clicks','Accessibility','Mouse tools','KDE','25.04.3',2,4.2,24,'accessibility mouse clicking'],
 ['kdevelop','KDevelop','Integrated Development Environment','Developer Tools','Development environments','KDE','6.2.0',71,4.5,168,'code programming c++ python ide'],
 ['kalgebra','KAlgebra','Graph Calculator','Science and Engineering','Mathematics','KDE','25.04.3',6,4.5,61,'math graph algebra education'],
 ['filelight','Filelight','Disk Usage Statistics','System Settings','Storage','KDE','25.04.3',5,4.7,234,'disk space storage system'],
 ['partitionmanager','KDE Partition Manager','Manage disks, partitions and file systems','System Settings','Storage','KDE','25.04.3',12,4.5,118,'disk storage partition system']
];
const paragraphs = {
 kolourpaint:['KolourPaint is a simple painting program for creating raster images. It is useful for everyday tasks such as drawing diagrams, editing screenshots and touching up photographs.','Work with brushes, shapes, text, selections and a familiar color palette. KolourPaint supports common image formats and is designed to be easy to use.'],
 krita:['Krita is a professional free and open source painting program. It is made by artists who want to see affordable art tools for everyone.','Create concept art, textures, matte paintings, illustrations and comics with a customizable brush engine, layers, color management and animation tools.'],
 kdenlive:['Kdenlive is a free and open source video editor, built on the MLT Framework and KDE Frameworks. Arrange video and audio on a multi-track timeline.','Edit many audio and video formats, create titles and transitions, apply effects and use proxy clips to work with high-resolution footage.'],
 gcompris:['GCompris is a high-quality educational software suite with a large number of activities for children aged 2 to 10.','Discover activities in reading, arithmetic, science, geography and computer discovery, with a playful approach to learning.'],
 gwenview:['Gwenview is a fast and easy to use image viewer by KDE, ideal for browsing and displaying a collection of images.','It can load and save all common image formats, browse folders with thumbnails, zoom and pan large pictures, and rotate images.'],
 kpat:['KPatience brings a selection of solitaire card games to your desktop, including Klondike, Freecell, Spider and more.','Choose a game, follow the built-in rules and enjoy a quiet challenge. A solver and hints can help when you get stuck.']
};
export const catalog = rows.map(([id,name,summary,category,subcategory,developer,version,size,rating,ratingCount,keywords,launch,source='fedora'])=>({
 id,name,summary,category,subcategory,developer,version,size,installedSize:Math.round(size*2.8),rating,ratingCount,keywords,launch:launch||null,source,
 appId:developer==='KDE'||id==='krita'?'org.kde.'+id:({firefox:'org.mozilla.firefox',vlc:'org.videolan.VLC',gimp:'org.gimp.GIMP',inkscape:'org.inkscape.Inkscape',libreoffice:'org.libreoffice.LibreOffice',chromium:'org.chromium.Chromium',thunderbird:'org.mozilla.Thunderbird',audacity:'org.audacityteam.Audacity',minetest:'org.luanti.luanti'}[id]||id),
 icon:id==='firefox'?'assets/firefox/logo.svg':assets.icons[id]||'assets/breeze/settings/applications-graphics.svg',
 screenshots:assets.screenshots[id]||[],
 description:paragraphs[id]||[summary+'. '+name+' is a free and open source application from '+developer+'.', 'Visit the project homepage for documentation, current releases and the full list of features.'],
 license:['firefox','thunderbird','libreoffice'].includes(id)?'MPL-2.0':id==='chromium'?'BSD-3-Clause':id==='minetest'?'LGPL-2.1-or-later':'GPL-2.0-or-later',
 website:id==='gcompris'?'https://gcompris.net/index-en.html':developer==='KDE'||id==='krita'?'https://apps.kde.org/'+id+'/':({firefox:'https://www.mozilla.org/firefox/',vlc:'https://www.videolan.org/vlc/',gimp:'https://www.gimp.org/',inkscape:'https://inkscape.org/',libreoffice:'https://www.libreoffice.org/',audacity:'https://www.audacityteam.org/',chromium:'https://www.chromium.org/',thunderbird:'https://www.thunderbird.net/',minetest:'https://www.luanti.org/'}[id]),
 kind:'application',architecture:'x86_64',release:'2025-07-01'
}));
const addonRows=[
 ['kate-snippets','Code Snippets','Reusable text snippets for the Kate editor.','Application Addons','Kate','kate'],
 ['kate-lsp','Language Server Configuration','Language server settings for Kate.','Application Addons','Kate','kate'],
 ['krita-brushes','Watercolor Brush Presets','Watercolor brush presets for Krita.','Application Addons','Krita','krita'],
 ['krita-palettes','Pastel Color Palettes','Soft color palettes for digital illustration in Krita.','Application Addons','Krita','krita'],
 ['konsole-profile','Development Profile','A terminal profile for development work.','Application Addons','Konsole','konsole'],
 ['plasma-clock','Digital Clock','A time and date widget for Plasma.','Plasma Addons','Widgets','plasma'],
 ['plasma-notes','Sticky Notes','Keep a short note on the Plasma desktop.','Plasma Addons','Widgets','plasma'],
 ['breeze-desktop','Breeze Desktop Theme','The familiar Breeze desktop appearance.','Plasma Addons','Desktop themes','plasma'],
 ['breeze-style','Breeze Plasma Style','Panels and widgets in the Breeze style.','Plasma Addons','Plasma styles','plasma'],
 ['wallpaper-cascade','Cascade Wallpaper','The Cascade wallpaper by KDE.','Plasma Addons','Wallpapers','plasma'],
 ['breeze-icons','Breeze Icons','KDE’s official scalable icon theme.','Plasma Addons','Icons','plasma'],
 ['breeze-cursors','Breeze Cursors','KDE’s Breeze pointer theme.','Plasma Addons','Cursors','plasma'],
 ['breeze-decoration','Breeze Window Decorations','Breeze titlebars and window controls.','Plasma Addons','Window decorations','plasma']
];
for (const [id,name,summary,category,subcategory,parent] of addonRows) catalog.push({id,name,summary,category,subcategory,developer:['breeze-desktop','breeze-style','breeze-icons','breeze-cursors','breeze-decoration','wallpaper-cascade'].includes(id)?'KDE':'KDE Store',version:'1.0',size:2,installedSize:5,rating:4.5,ratingCount:12,keywords:subcategory+' extension addon customization',launch:null,source:'kns',appId:'org.kde.store.'+id,icon:assets.icons[parent]||breezeIcon('plasma'),screenshots:[],preview:id==='wallpaper-cascade'?'assets/wallpapers/cascade.webp':id==='breeze-desktop'?'assets/settings/breeze-dark.webp':null,description:[summary,'Get it from the KDE Store and use it right away.'],license:id.startsWith('breeze')?'LGPL-3.0-or-later':'GPL-2.0-or-later',kind:category==='Plasma Addons'?'plasma-addon':'application-addon',architecture:'Any',website:'https://store.kde.org/'});
export const findApp = id => catalog.find(a=>a.id===id);
export const initialSources = [
 {id:'fedora',name:'Fedora Linux',type:'PackageKit',url:'https://mirrors.fedoraproject.org/',description:'Distribution packages · simulated PackageKit backend',enabled:true,available:true,builtin:true},
 {id:'flathub',name:'Flathub',type:'Flatpak',url:'https://dl.flathub.org/repo/flathub.flatpakrepo',description:'Flatpak applications · local catalog, no remote connection',enabled:true,available:true,builtin:true},
 {id:'kns',name:'KDE Store',type:'KNewStuff',url:'https://store.kde.org/',description:'Application and Plasma add-ons · locally seeded collection',enabled:true,available:true,builtin:true},
 {id:'snap',name:'Snap Store',type:'Snap',url:'https://snapcraft.io/',description:'Snap backend is not available in this desktop simulation',enabled:false,available:false,builtin:true},
 {id:'appimage',name:'AppImage catalog',type:'AppImage',url:'https://appimage.org/',description:'No AppImage catalog backend is configured',enabled:false,available:false,builtin:true}
];
export const initialUpdates=[
 {id:'update-firefox',app:'firefox',name:'Firefox',current:'139.0',next:'140.0',size:91,group:'Application updates',description:'Browser stability and compatibility improvements.'},
 {id:'update-dolphin',app:'dolphin',name:'Dolphin',current:'25.04.2',next:'25.04.3',size:12,group:'Application updates',description:'File browsing and thumbnail reliability fixes.'},
 {id:'update-plasma',name:'Plasma Workspace',current:'6.3.5',next:'6.4.2',size:54,group:'System/package updates',description:'Desktop and session improvements. Simulated restart required.',restart:true},
 {id:'update-frameworks',name:'KDE Frameworks',current:'6.14.0',next:'6.15.0',size:32,group:'System/package updates',description:'Shared KDE library maintenance update.'},
 {id:'update-runtime',name:'Freedesktop Flatpak Runtime',current:'24.08.20',next:'24.08.21',size:45,group:'Other updates',source:'flathub',description:'Shared runtime improvements for Flatpak applications.'}
];
