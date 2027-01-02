/* =====================================================================
   疆域 1939 · 欧洲战场（v0.5 作战地图版）
   353 省陆地；23 个 1939 年真实国家
   陆军 5 种 · 海军 5 种 · 空军 2 种；科技 5 条线按年份横向展开
   ===================================================================== */

const ME='G';
const ALLC=['G','P','F','I','S','B','E','T','W','O','D','L','R','H','J','V','Y','U','C','Z','M','K','N'];
const AI_WAR=ALLC.filter(c=>c!==ME);
const NEU=['E','T','W','O','D','L','R','H','J','V','Y','U','C','Z','M','K','N'];
const CN={G:'德国',P:'波兰',F:'法国',I:'意大利',S:'苏联',B:'英国',E:'西班牙',T:'土耳其',
          W:'瑞典',O:'挪威',D:'丹麦',L:'芬兰',R:'罗马尼亚',H:'匈牙利',J:'南斯拉夫',V:'保加利亚',
          Y:'希腊',U:'荷兰',C:'比利时',Z:'瑞士',M:'立陶宛',K:'拉脱维亚',N:'爱沙尼亚',
          X:'中立区'};
const FG={G:'#93a6bd',P:'#e8958f',F:'#6c92e0',I:'#9cc78c',S:'#e08a8a',B:'#6fc0d8',
          E:'#d6bf8a',T:'#b89ad0',W:'#7fb4d6',O:'#9cc4a8',D:'#d6a98a',L:'#a9a9d6',
          R:'#d6b07f',H:'#c8ac7a',J:'#9a92d0',V:'#a8c48f',Y:'#8fd0cf',
          U:'#e0b07f',C:'#c8947a',Z:'#d69090',M:'#8fb6c4',K:'#b096c8',N:'#8fc4b0',
          X:'#8a8a80'};

const TBASE={plain:'#939c7a',hill:'#aa9c76',forest:'#5d7554',river:'#6f9489',city:'#99988f'};
const TERR={plain:{n:'平原',d:1.0},hill:{n:'丘陵',d:1.2},forest:{n:'林地',d:1.3},
            river:{n:'河',d:1.2},city:{n:'城市',d:1.5}};

/* 单位：cls = land / sea / air */
const UNITS={
  inf: {n:'步兵师',cost:30,hp:100,atk:30,def:15,mv:1,rng:1,cls:'land',ico:'步'},
  mech:{n:'摩托化师',cost:45,hp:110,atk:38,def:18,mv:2,rng:1,cls:'land',ico:'摩'},
  tank:{n:'装甲师',cost:75,hp:140,atk:55,def:28,mv:2,rng:1,cls:'land',ico:'装'},
  arty:{n:'炮兵旅',cost:60,hp:80,atk:42,def:10,mv:1,rng:3,minRng:2,cls:'land',ico:'炮'},
  atgun:{n:'反坦克营',cost:40,hp:70,atk:20,atkVeh:45,def:12,mv:1,rng:2,cls:'land',ico:'反'},
  dd:  {n:'驱逐舰',cost:55,hp:90,atk:32,def:20,mv:3,rng:1,cls:'sea',ico:'驱',port:1},
  bb:  {n:'战列舰',cost:95,hp:170,atk:58,def:35,mv:2,rng:2,cls:'sea',ico:'战',port:1},
  ss:  {n:'潜艇',cost:50,hp:70,atk:28,def:12,mv:3,rng:1,cls:'sea',ico:'潜',port:1,tech:'navy1'},
  tp:  {n:'运输船',cost:40,hp:60,atk:0,def:8,mv:3,rng:0,cls:'sea',ico:'运',port:1,cap:1},
  cv:  {n:'航空母舰',cost:110,hp:160,atk:45,def:30,mv:3,rng:3,cls:'sea',ico:'航',port:1,tech:'navy4'},
  ftr: {n:'战斗机',cost:60,hp:80,atk:34,def:14,mv:4,rng:3,cls:'air',ico:'歼',tech:'air1'},
  bom: {n:'轰炸机',cost:85,hp:90,atk:48,def:10,mv:4,rng:4,cls:'air',ico:'轰',tech:'air2'}
};
/* 打击偏好：按目标类别给攻击力乘系数，0 = 打不到 */
const PREF={
  inf:{land:1,sea:0,air:0}, mech:{land:1,sea:0,air:0}, tank:{land:1,sea:0,air:0},
  arty:{land:1,sea:.7,air:0}, atgun:{land:1,sea:0,air:0},
  dd:{land:1.0,sea:1.15,air:.6}, bb:{land:1.45,sea:1.25,air:.5},
  ss:{land:0,sea:1.3,air:0}, tp:{land:0,sea:.15,air:0}, cv:{land:1.1,sea:1.15,air:.4},
  ftr:{land:.5,sea:.6,air:1.5}, bom:{land:1.45,sea:1.2,air:.3}
};

/* 科技树：6 个年代列，5 条支线 */
const YEARS=['1918','1939','1941','1943','1945','现代'];
const BR=[{k:'eco',n:'经济'},{k:'fort',n:'工事'},{k:'army',n:'陆军'},{k:'navy',n:'海军'},{k:'air',n:'空军'}];
const TECH=[
  {id:'eco1',br:'eco',yr:0,n:'工业基础',cost:35,d:'收入 +12%'},
  {id:'eco2',br:'eco',yr:1,n:'战时经济',cost:55,d:'收入 +12%'},
  {id:'eco3',br:'eco',yr:3,n:'合成燃料',cost:70,d:'造兵费用 −10%'},
  {id:'eco4',br:'eco',yr:4,n:'总体战',cost:95,d:'收入 +20%'},
  {id:'eco5',br:'eco',yr:5,n:'大陆市场',cost:120,d:'收入 +25%，造兵 −10%'},
  {id:'fort1',br:'fort',yr:0,n:'野战工事',cost:30,d:'城防 +15%'},
  {id:'fort2',br:'fort',yr:2,n:'混凝土碉堡',cost:55,d:'城防 +20%'},
  {id:'fort3',br:'fort',yr:3,n:'防空火网',cost:65,d:'抗空袭 +35%'},
  {id:'fort4',br:'fort',yr:4,n:'大西洋壁垒',cost:90,d:'城防 +25%'},
  {id:'fort5',br:'fort',yr:5,n:'导弹防空网',cost:120,d:'抗空袭 +50%，城防 +20%'},
  {id:'army1',br:'army',yr:0,n:'步兵武器',cost:30,d:'步兵攻 +15%'},
  {id:'army2',br:'army',yr:1,n:'装甲集群',cost:60,d:'装甲攻 +18%'},
  {id:'army3',br:'army',yr:2,n:'摩托化',cost:55,d:'摩托化攻 +15%'},
  {id:'army4',br:'army',yr:3,n:'炮兵协同',cost:65,d:'炮兵射程 +1'},
  {id:'army5',br:'army',yr:4,n:'装甲洪流',cost:95,d:'装甲攻 +25%'},
  {id:'army6',br:'army',yr:5,n:'机械化步兵',cost:120,d:'步/摩攻 +20%，移动 +1'},
  {id:'navy1',br:'navy',yr:0,n:'造船工艺',cost:35,d:'舰船造价 −15%，解锁潜艇'},
  {id:'navy2',br:'navy',yr:2,n:'雷达',cost:55,d:'舰炮攻 +15%'},
  {id:'navy3',br:'navy',yr:3,n:'狼群战术',cost:65,d:'潜艇攻 +30%'},
  {id:'navy4',br:'navy',yr:4,n:'航母',cost:100,d:'解锁航空母舰'},
  {id:'navy5',br:'navy',yr:5,n:'导弹巡洋舰',cost:120,d:'舰炮攻 +25%'},
  {id:'air1',br:'air',yr:1,n:'战斗机',cost:55,d:'解锁战斗机'},
  {id:'air2',br:'air',yr:2,n:'轰炸机',cost:65,d:'解锁轰炸机'},
  {id:'air3',br:'air',yr:3,n:'战术轰炸',cost:70,d:'轰炸机攻 +20%'},
  {id:'air4',br:'air',yr:4,n:'制空权',cost:85,d:'战斗机攻 +25%'},
  {id:'air5',br:'air',yr:5,n:'喷气时代',cost:120,d:'战斗机攻 +30%'}
];

/* ---------------- 地图骨架（1939 欧洲，真实海域留空） ---------------- */
const MAP=[
 '...................................OOOOOOOLOO...........',
 '................................OOWWLOOOLLLLSSSSSSSSS...',
 '.............................OOWWWWWWWLLLLLLLSSSSSSSSSSS',
 '............................OOWWWWWWWWLLLLLLSSSSSSSSSSSS',
 '..........................OOOWWWWWWWW..LLLLLLSSSSSS..S..',
 '.........................OOOWWWWWWWW...LLLLLLSSSSSS.SSS.',
 '......................OOOOWWWWWWWW...LLLLLLLLSSSSSSSSSSS',
 '...................OOOOOOOWWWWWW....LLLLLLLLLLLSSSSSSSSS',
 '..................OOOOOOOOWWWWWW....LLLLLLLLLSSSSSSSSSSS',
 '...................OOOOOOOWWWWWW.....LLLLLLSSSSSSSSSSSSS',
 '...................OOOOOOWWWWWWW.......NNNNSSSSSSSSSSSSS',
 '.......BB...........O....WWWWWW........NNNNSSSSSSSSSSSSS',
 '......BBBB................WWWWW.....KKMKKKKSSSSSSSSSSSSS',
 '.......BBB............DD...WW.......MMMMKKKSSSSSSSSSSSSS',
 '........BBB...........DD...........SSMMMMSSSSSSSSSSSSSSS',
 '...BBB...BBBB.........GGGGGG.PPPPPPPPPMSSSSSSSSSSSSSSSSS',
 '...BBB..BBBBBB....UUGGGGGGGGPPPPPPPPPPPSSSSSSSSSSSSSSSSS',
 '.......BBBBBBB...UUGGGGGGGGGGPPPPPPPPPSSSSSSSSSSSSSSSSSS',
 '.......BBBB....FCCCCGGGGGGGGGGPPPPPPPPPSSSSSSSSSSSSSSSSS',
 '.........B...FFFFFFCGGGGGGGGGGGGGPPPPSSSSSSSSSSSSSSSSSSS',
 '.........FFFFFFFFFFFFGGGGGGGGGGGGGGHGSSSSSSSSSSSSSSSSSSS',
 '..........FFFFFFFFFFZZZGGGGGGGGHHHHHHRRRRRRSSSSSSSSSSSSS',
 '...........FFFFFFFFZZZZZIIIIJJJHHHHHRRRRRRRSSS.SSSSS.SSS',
 '............FFFFFFFFFIIIII..JJJJJJJJRRRRRRRRR...SSS...SS',
 '...........FFFFFFFFFFI.III...JJJJJJJJRRRRRRR............',
 '...EEEEEEEEFFFFFF.......IIII...JJJJJJJVVVVV.............',
 '...EEEEEEEEEEEEE.........IIII....JIJJVVVVVT.............',
 '...EEEEEEEEEEE.........F....II....IJYYYYYTTTTTTTTTTTTT..',
 '...EEEEEEEEEE..........I......I...IYYY....TTTTTTTTTTTTTT',
 '...EEEEEEEEEE......................YYY....TTTTTTTTTTTTTT',
 '...EEEEEEEEE........................YYY...TTTTTTTTTTTTTT',
 '......EEEEE....FFFFFFFFFF...I........Y.....TTTTTTT.T....',
 '......FFFEFFFFFFFFFFFFFFF...............................',
 '......FFF.FFFFFFFFFFFFFF................Y...............'
];
const ROWS=MAP.length, COLS=MAP[0].length;
const GRID=MAP.map(r=>r.split(''));

const NAMES={
  G:['柏林','汉堡','不来梅','汉诺威','明斯特','科隆','埃森','卡塞尔','莱比锡','德累斯顿','布雷斯劳','纽伦堡','慕尼黑','斯图加特','法兰克福','美因茨','波鸿','多特蒙德','基尔','马格德堡','但泽','柯尼斯堡','布拉格','布尔诺','皮尔森','维也纳','格拉茨','林茨','萨尔茨堡','因斯布鲁克','克拉根福','科希策','布拉迪斯拉发','尼特拉','日利纳'],
  P:['华沙','罗兹','克拉科夫','凯尔采','卢布林','比亚韦斯托克','格丁尼亚','波兹南','托伦','琴斯托霍瓦','卡托维兹','利沃夫','斯坦尼斯拉沃夫','塔尔努夫','谢德尔采','普沃茨克','格罗德诺','布列斯特'],
  F:['巴黎','里尔','鲁昂','兰斯','斯特拉斯堡','南锡','第戎','里昂','格勒诺布尔','马赛','尼斯','土伦','蒙彼利埃','图卢兹','波尔多','阿让','南特','雷恩','布雷斯特','利摩日','克莱蒙','阿雅克修','沙隆','安纳西','突尼斯','比塞大','苏塞','斯法克斯','加贝斯','阿尔及尔','奥兰','君士坦丁','安纳巴','卡萨布兰卡','拉巴特','丹吉尔','非斯','马拉喀什','阿维尼翁','尼姆','佩皮尼昂','巴约讷','昂热','勒芒','图尔','奥尔良','特鲁瓦','梅斯','贝桑松','沙特尔','凡尔赛','戛纳'],
  B:['伦敦','曼彻斯特','伯明翰','利物浦','利兹','纽卡斯尔','设菲尔德','诺丁汉','布里斯托','普利茅斯','诺里奇','加的夫','爱丁堡','格拉斯哥','阿伯丁','贝尔法斯特','都柏林','科克'],
  I:['米兰','都灵','热那亚','威尼斯','博洛尼亚','佛罗伦萨','罗马','那不勒斯','巴里','塔兰托','巴勒莫','卡塔尼亚','卡利亚里','的里雅斯特','地拉那'],
  S:['莫斯科','列宁格勒','基辅','明斯克','哈尔科夫','敖德萨','罗斯托夫','斯大林格勒','高尔基','古比雪夫','斯维尔德洛夫斯克','车里雅宾斯克','彼尔姆','喀山','萨拉托夫','沃罗涅日','库尔斯克','奥廖尔','图拉','加里宁','斯摩棱斯克','维捷布斯克','戈梅利','布良斯克','切尔尼戈夫','日托米尔','文尼察','第聂伯罗彼德罗夫斯克','扎波罗热','尼古拉耶夫','塞瓦斯托波尔','辛菲罗波尔','刻赤','塔甘罗格','克拉斯诺达尔','格罗兹尼','巴库','第比利斯','埃里温','阿斯特拉罕','乌法','奥伦堡','莫洛托夫','伊热夫斯克','雅罗斯拉夫尔','伊万诺沃','弗拉基米尔','梁赞','坦波夫','彭萨','乌里扬诺夫斯克','恩格斯','摩尔曼斯克','阿尔汉格尔斯克','沃洛格达','彼得罗扎沃茨克','诺夫哥罗德','普斯科夫','大卢基','勒热夫','维亚济马','卡卢加','谢尔普霍夫','科洛姆纳','米丘林斯克','叶列茨','利夫内','别尔哥罗德','伊久姆','斯拉维扬斯克','马里乌波尔','梅利托波尔','赫尔松','克里沃罗格','基洛夫格拉德','乌曼','白采尔科维','莫济里','博布鲁伊斯克','莫吉廖夫','波洛茨克','德鲁斯基宁凯','科韦利','卢茨克','罗夫诺','捷尔诺波尔','切尔诺夫策','卡缅涅茨','普罗斯库罗夫','兹梅林卡','巴尔塔','蒂拉斯波尔','基希讷乌','伊兹梅尔','阿克尔曼','洛佐瓦亚','库皮扬斯克','瓦卢伊基','鲍里索格列布斯克','巴拉绍夫','克拉斯内','库兹涅茨克','塞兹兰','布祖卢克','奥尔斯克','特罗伊茨克','兹拉托乌斯特'],
  E:['马德里','巴塞罗那','瓦伦西亚','塞维利亚','毕尔巴鄂','萨拉戈萨','马拉加','格拉纳达','穆尔西亚','巴利亚多利德','拉科鲁尼亚','奥维耶多','桑坦德','萨拉曼卡','巴达霍斯','加的斯','帕尔马','里斯本','波尔图','科英布拉','布拉加','法鲁','埃武拉','梅利利亚'],
  T:['安卡拉','伊斯坦布尔','伊兹密尔','布尔萨','安塔利亚','阿达纳','科尼亚','开塞利','萨姆松','特拉布宗','埃尔祖鲁姆','迪亚巴克尔','加济安泰普','梅尔辛','埃迪尔内','恰纳卡莱','巴勒克埃西尔','马尼萨','艾登','卡尔斯','里泽','锡诺普'],
  W:['斯德哥尔摩','哥德堡','马尔默','乌普萨拉','北雪平','林雪平','延雪平','卡尔斯塔德','厄勒布鲁','松兹瓦尔','于默奥','吕勒奥','维斯比','哈尔姆斯塔德','卡尔马','韦斯特罗斯','耶夫勒','基律纳','谢莱夫特奥','皮特奥','海讷桑德','胡迪克斯瓦尔','法伦','博伦厄','穆拉','卡尔斯克鲁纳','于斯塔德','隆德','赫尔辛堡','特罗尔海坦','舍夫德','乌德瓦拉'],
  O:['奥斯陆','卑尔根','特隆赫姆','斯塔万格','克里斯蒂安桑','纳尔维克','特罗姆瑟','哈马尔','奥勒松','博德','孔斯贝格','利勒哈默尔','约维克','德拉门','滕斯贝格','希恩','阿伦达尔','莫尔德','哈尔斯塔','阿尔塔','哈默菲斯特'],
  D:['哥本哈根','奥胡斯','欧登塞','奥尔堡','埃斯比约','科灵'],
  L:['赫尔辛基','维普里','图尔库','坦佩雷','拉赫蒂','科特卡','库奥皮奥','奥卢','于韦斯屈莱','瓦萨','罗瓦涅米','佩察莫','凯米','卡亚尼','米凯利','萨翁林纳','海门林纳','波里','劳马','塞伊奈约基','科科拉','约恩苏','索尔塔瓦拉','汉科','伊马特拉','拉彭兰塔','福尔萨'],
  R:['布加勒斯特','普洛耶什蒂','克拉约瓦','康斯坦察','克卢日','蒂米什瓦拉','阿拉德','锡比乌','布拉索夫','雅西','加拉茨','巴亚马雷','苏恰瓦','皮特什蒂'],
  H:['布达佩斯','德布勒森','塞格德','杰尔','佩奇','米什科尔茨','尼赖吉哈佐'],
  J:['贝尔格莱德','诺维萨德','尼什','克拉古耶瓦茨','苏博蒂察','萨格勒布','卢布尔雅那','萨拉热窝','莫斯塔尔','斯普利特','波德戈里察','斯科普里','库马诺沃','比托拉','韦莱斯','奥赫里德'],
  V:['索非亚','普罗夫迪夫','瓦尔纳','布尔加斯','鲁塞','旧扎戈拉','普列文'],
  Y:['雅典','萨洛尼卡','帕特雷','拉里萨','约阿尼纳','干尼亚','伊拉克利翁','卡瓦拉','塞雷斯','纳夫普利翁'],
  U:['阿姆斯特丹','鹿特丹','乌得勒支','埃因霍温','海牙','哈勒姆'],
  C:['布鲁塞尔','安特卫普','列日','卢森堡','根特','布鲁日','那慕尔'],
  Z:['伯尔尼','苏黎世','日内瓦','巴塞尔','洛桑','卢塞恩','温特图尔','沙夫豪森'],
  M:['维尔纽斯','考纳斯','克莱佩达','希奥利艾','帕内韦日斯'],
  K:['里加','利耶帕亚','瓦尔米耶拉','陶格夫匹尔斯'],
  N:['塔林','塔尔图','纳尔瓦','派尔努']
};
const CAPITALS={G:'柏林',P:'华沙',F:'巴黎',I:'罗马',S:'莫斯科',B:'伦敦',
                E:'马德里',T:'安卡拉',W:'斯德哥尔摩',O:'奥斯陆',D:'哥本哈根',L:'赫尔辛基',
                R:'布加勒斯特',H:'布达佩斯',J:'贝尔格莱德',V:'索非亚',Y:'雅典',
                U:'阿姆斯特丹',C:'布鲁塞尔',Z:'伯尔尼',M:'维尔纽斯',K:'里加',N:'塔林'};

const PROV={}, IDS=[], SEAS=[], AT={};
(function build(){
  const byC={};
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
    const ch=GRID[r][c];
    if(ch==='.'){
      const id='sea'+r+'_'+c;
      PROV[id]={id,sea:true,r,c,t:'sea',o:null,lv:0,name:''};
      AT[r+','+c]=id; SEAS.push(id); continue;
    }
    (byC[ch]=byC[ch]||[]).push([r,c]);
  }
  Object.keys(byC).forEach(code=>{
    const cells=byC[code].sort((a,b)=> a[0]-b[0] || a[1]-b[1]);
    const list=NAMES[code]||[];
    cells.forEach(([r,c],i)=>{
      const raw=list[i] || (CN[code]+'第'+(i+1)+'区');
      const city=raw===CAPITALS[code];
      const h=Math.abs(Math.sin(r*7.1+c*13.7));
      const t=city?'city':(h<.46?'plain':h<.64?'hill':h<.84?'forest':'river');
      const lv=city?2:(i%7===2?1:0);
      const id=code+(i+1);
      PROV[id]={id,name:raw,t,lv,o:code,r,c,sea:false};
      AT[r+','+c]=id; IDS.push(id);
    });
  });
  /* 首都搬到真实经纬度对应的那一格 */
  const CAPC={G:[52.5,13.4],P:[52.2,21.0],F:[48.9,2.4],I:[41.9,12.5],S:[55.8,37.6],B:[51.5,-0.1],
              E:[40.4,-3.7],T:[39.9,32.9],W:[59.3,18.1],O:[59.9,10.7],D:[55.7,12.6],L:[60.2,24.9],
              R:[44.4,26.1],H:[47.5,19.0],J:[44.8,20.5],V:[42.7,23.3],Y:[38.0,23.7],
              U:[52.4,4.9],C:[50.8,4.4],Z:[46.9,7.4],M:[54.7,25.3],K:[56.9,24.1],N:[59.4,24.8]};
  Object.keys(CAPC).forEach(code=>{
    const nm=CAPITALS[code]; if(!nm) return;
    const c0=(CAPC[code][1]+12.0)/0.9285714285714286, r0=(70.6-CAPC[code][0])/1.0764705882352942;
    let best=null,bd=1e9,cur=null;
    IDS.forEach(id=>{ const p=PROV[id]; if(p.o!==code) return;
      if(p.name===nm) cur=id;
      const d=(p.r-r0)*(p.r-r0)+(p.c-c0)*(p.c-c0);
      if(d<bd){ bd=d; best=id; }
    });
    if(!best) return;
    const a=PROV[best], b=cur?PROV[cur]:null;
    if(b&&b!==a){
      const tn=a.name;
      a.name=b.name; b.name=tn;                 // 只换名字，城市等级归位到 best
      if(b.lv===2){ b.lv=1; b.t=(b.t==='city'?'plain':b.t); }
    }
    a.name=nm; a.t='city'; a.lv=2;
  });
})();

/* ---------------- 河山走向（同时用来保护这些省不被并掉） ---------------- */
const RIVER_DEF=[
  ['阿尔萨斯-洛林','莱茵兰','鲁尔'],
  ['巴伐利亚','布达佩斯','贝尔格莱德','布加勒斯特'],
  ['克拉科夫','华沙','格丁尼亚'],
  ['斯摩棱斯克','基辅','第聂伯罗','敖德萨'],
  ['米兰','威尼斯'],
  ['巴黎','诺曼底']
];
const RIDGE_DEF=[
  ['里昂','米兰','威尼斯'],
  ['克拉科夫','利沃夫','布达佩斯','蒂米什瓦拉'],
  ['毕尔巴鄂','巴塞罗那'],
  ['索菲亚','斯科普里','萨洛尼卡']
];

/* ---------------- 相邻小省合成大省（城市、河口山口不动） ---------------- */
(function mergeSmall(){
  const PROTECT=new Set();
  RIVER_DEF.concat(RIDGE_DEF).forEach(a=>a.forEach(n=>PROTECT.add(n)));
  IDS.forEach(id=>{ PROV[id].cells=[[PROV[id].r,PROV[id].c]]; });
  const hh=(a,b)=>{ const v=Math.sin(a*127.1+b*311.7)*43758.5453; return v-Math.floor(v); };
  const rawNbr=id=>{
    const p=PROV[id], out=[];
    p.cells.forEach(([r,c])=>{
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr,dc])=>{
        const k=AT[(r+dr)+','+(c+dc)];
        if(k&&k!==id&&out.indexOf(k)<0) out.push(k);
      });
    });
    return out;
  };
  let idx=0;
  [0.85].forEach(thr=>IDS.slice().forEach(id=>{
    const p=PROV[id];
    if(p.sea||p.dead||p.lv>0||PROTECT.has(p.name)) return;
    idx++;
    if(hh(idx,p.r*7+p.c*3)>thr) return;
    const cand=rawNbr(id).filter(k=>PROV[k]&&!PROV[k].sea&&!PROV[k].dead&&
      PROV[k].o===p.o&&PROV[k].cells.length<5);
    if(!cand.length) return;
    const host=cand[Math.floor(hh(idx+9,p.c*5+p.r)*997)%cand.length];
    PROV[host].cells=PROV[host].cells.concat(p.cells);
    p.cells.forEach(([r,c])=>{ AT[r+','+c]=host; });
    p.dead=true; p.cells=[];
  }));
  for(let i=IDS.length-1;i>=0;i--) if(PROV[IDS[i]].dead) IDS.splice(i,1);
})();
/* 合并之后重新发一次名字：按行优先扫，名字按地理顺序取，保证不重复 */
(function renameAfterMerge(){
  const byC={};
  IDS.forEach(id=>{ const p=PROV[id]; (byC[p.o]=byC[p.o]||[]).push(p); });
  Object.keys(byC).forEach(code=>{
    const list=NAMES[code]||[];
    const arr=byC[code].sort((a,b)=>a.r-b.r||a.c-b.c);
    let i=0;
    arr.forEach(p=>{
      if(i<list.length){ p.name=list[i]; i++; }
      else p.name=(CN[code]||'')+'边区';
    });
  });
})();
function placeCapitals(){
  const CAPC={G:[52.5,13.4],P:[52.2,21.0],F:[48.9,2.4],I:[41.9,12.5],S:[55.8,37.6],B:[51.5,-0.1],
              E:[40.4,-3.7],T:[39.9,32.9],W:[59.3,18.1],O:[59.9,10.7],D:[55.7,12.6],L:[60.2,24.9],
              R:[44.4,26.1],H:[47.5,19.0],J:[44.8,20.5],V:[42.7,23.3],Y:[38.0,23.7],
              U:[52.4,4.9],C:[50.8,4.4],Z:[46.9,7.4],M:[54.7,25.3],K:[56.9,24.1],N:[59.4,24.8]};
  Object.keys(CAPC).forEach(code=>{
    const nm=CAPITALS[code]; if(!nm) return;
    const c0=(CAPC[code][1]+12.0)/0.9285714285714286, r0=(70.6-CAPC[code][0])/1.0764705882352942;
    let best=null,bd=1e9,cur=null;
    IDS.forEach(id=>{ const p=PROV[id]; if(p.o!==code) return;
      if(p.name===nm) cur=id;
      const d=(p.r-r0)*(p.r-r0)+(p.c-c0)*(p.c-c0);
      if(d<bd){ bd=d; best=id; } });
    if(!best) return;
    const a=PROV[best], b=cur?PROV[cur]:null;
    if(b&&b!==a){
      const tn=a.name;
      a.name=b.name; b.name=tn;                 // 只换名字，城市等级归位到 best
      if(b.lv===2){ b.lv=1; b.t=(b.t==='city'?'plain':b.t); }
    }
    a.name=nm; a.t='city'; a.lv=2;
  });
}
placeCapitals();
/* 离岛按真实地名钉住，避免被大国的省名池随机分到内陆名 */
(function pinIslands(){
  const PIN=[[31,28,'巴勒莫'],[28,23,'卡利亚里'],[27,23,'阿雅克修'],[33,40,'干尼亚']];
  PIN.forEach(function(a){
    const id=AT[a[0]+','+a[1]]; if(!id) return;
    const p=PROV[id]; if(p.name===a[2]) return;
    const other=IDS.find(k=>PROV[k].name===a[2]);
    if(other&&other!==id) PROV[other].name=p.name;
    p.name=a[2];
  });
})();
const NAME2ID={};
IDS.forEach(id=>{ if(!PROV[id].sea) NAME2ID[PROV[id].name]=id; });

const LAND=IDS.length;

/* 沿海国至少要有一个港口城市（Lv≥1），否则造不了船 */
(function ports(){
  const coastal=id=>nbrs(id).some(x=>PROV[x].sea);
  Object.keys(NAMES).forEach(code=>{
    const mine=IDS.filter(id=>PROV[id].o===code);
    if(mine.some(id=>PROV[id].lv>0&&coastal(id))) return;
    const c=mine.find(id=>coastal(id));
    if(c) PROV[c].lv=1;
  });
})();
function nbrs(id){
  const p=PROV[id]; if(!p) return [];
  const out=[], cells=p.cells||[[p.r,p.c]];
  cells.forEach(([r,c])=>{
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr,dc])=>{
      const k=AT[(r+dr)+','+(c+dc)];
      if(k&&k!==id&&out.indexOf(k)<0) out.push(k);
    });
  });
  return out;
}
const dist=(a,b)=>{
  const p=PROV[a],q=PROV[b];
  if(!p||!q) return 99;
  const A=p.cells||[[p.r,p.c]], B=q.cells||[[q.r,q.c]];
  let m=99;
  A.forEach(([r1,c1])=>B.forEach(([r2,c2])=>{
    const d=Math.abs(r1-r2)+Math.abs(c1-c2); if(d<m) m=d;
  }));
  return m;
};
const isCoast=id=>!PROV[id].sea && nbrs(id).some(x=>PROV[x].sea);
function seaNear(id){ return nbrs(id).find(x=>PROV[x].sea); }
const $=s=>document.querySelector(s);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const incomeOf=(lv,n)=>2+lv*2+Math.max(0,(n||1)-1);
const has=t=>S&&S.techs.indexOf(t)>=0;
function dateStr(turn){
  const d=new Date(Date.UTC(1939,8,1));
  d.setUTCDate(d.getUTCDate()+(turn-1)*7);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth()+1).padStart(2,'0')}.${String(d.getUTCDate()).padStart(2,'0')}`;
}
