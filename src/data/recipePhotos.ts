/**
 * The recipe photos (all from Unsplash, see photoCredits.ts): a 4:3 crop for cards and a 1:1 crop for
 * thumbnails, both centred on the food, WebP under 300 KB, plus a blurhash shown while each loads.
 */
export type RecipePhotoSet = { card: number; square: number; blurhash: string; squareBlurhash: string };

export const recipePhotos: Record<string, RecipePhotoSet> = {
  'crispy-beef-tacos': {
    card: require('../../assets/recipes/crispy-beef-tacos.webp'),
    square: require('../../assets/recipes/crispy-beef-tacos-square.webp'),
    blurhash: 'LiLNC_-nt9t8?IIntQbY~pk8WZR-',
    squareBlurhash: 'LdKmzW-TsrxD-pM_tRNG~ot2R:NG',
  },
  'hot-honey-chicken-burger': {
    card: require('../../assets/recipes/hot-honey-chicken-burger.webp'),
    square: require('../../assets/recipes/hot-honey-chicken-burger-square.webp'),
    blurhash: 'LJIN1;}m1j9|VvM|M|EMOrx]IV$*',
    squareBlurhash: 'LTJZFw}:EljFsEsBR,R-tQozNHxZ',
  },
  'salmon-poke-bowl': {
    card: require('../../assets/recipes/salmon-poke-bowl.webp'),
    square: require('../../assets/recipes/salmon-poke-bowl-square.webp'),
    blurhash: 'LLHwx*8w2eE1}?=y5SbtPAjExbNa',
    squareBlurhash: 'LWJGQ7rE9^-A}=$kR+t3THo0r^NZ',
  },
  'creamy-tomato-chicken': {
    card: require('../../assets/recipes/creamy-tomato-chicken.webp'),
    square: require('../../assets/recipes/creamy-tomato-chicken-square.webp'),
    blurhash: 'LDK]DZ9sO@}ZU^KQ]$R6Kh,.57^k',
    squareBlurhash: 'LBK+$BEJMx}sq@Kj]iIBLL;e4U%2',
  },
  'double-smash-burger': {
    card: require('../../assets/recipes/double-smash-burger.webp'),
    square: require('../../assets/recipes/double-smash-burger-square.webp'),
    blurhash: 'LLH1C{0g5X?ajE$%ENj[E1kAV[ax',
    squareBlurhash: 'LOGHVV9aAH-;nhxZI;bH0fxZniRj',
  },
  'honey-glazed-salmon': {
    card: require('../../assets/recipes/honey-glazed-salmon.webp'),
    square: require('../../assets/recipes/honey-glazed-salmon-square.webp'),
    blurhash: 'LyJ$c,xtt7$%}rtQXSs:xakWoykC',
    squareBlurhash: 'LvJrvckCoM$%}XoyS#s:spW=kVS#',
  },
  'fresh-tomato-basil-pasta': {
    card: require('../../assets/recipes/fresh-tomato-basil-pasta.webp'),
    square: require('../../assets/recipes/fresh-tomato-basil-pasta-square.webp'),
    blurhash: 'LJJGfl73-px]~Aw{M{Se^k$7Kjxb',
    squareBlurhash: 'LOJZr4F{%MtR~As:M{Sz^k$+O@xu',
  },
  'hot-honey-salmon-bowl': {
    card: require('../../assets/recipes/hot-honey-salmon-bowl.webp'),
    square: require('../../assets/recipes/hot-honey-salmon-bowl-square.webp'),
    blurhash: 'LNDue|$*0$NGxtoyRkRQ65R*#Sxb',
    squareBlurhash: 'LNG7uT$+9_jEtQtQR*M|2tM{w0%1',
  },
  'greek-salad': {
    card: require('../../assets/recipes/greek-salad.webp'),
    square: require('../../assets/recipes/greek-salad-square.webp'),
    blurhash: 'LRN]b5#8u3t7~BS5S#oyysXRXno#',
    squareBlurhash: 'LRNu|w#RTHv}}@NIs:kW%hR%xvtl',
  },
  'shakshuka': {
    card: require('../../assets/recipes/shakshuka.webp'),
    square: require('../../assets/recipes/shakshuka-square.webp'),
    blurhash: 'LIMFm??s5F}k%zE#I:R-02E0F1eS',
    squareBlurhash: 'LKLyWE^$AK^J.7SdXSS#0NVqO?RP',
  },
  'chilli-oil-dumplings': {
    card: require('../../assets/recipes/chilli-oil-dumplings.webp'),
    square: require('../../assets/recipes/chilli-oil-dumplings-square.webp'),
    blurhash: 'LELMqT=}^R%f-nIq?Gx[;Qt00L=w',
    squareBlurhash: 'LJKc]=-B%2${D*E2xuNJ~BEf9vn%',
  },
  'chicken-avocado-salad': {
    card: require('../../assets/recipes/chicken-avocado-salad.webp'),
    square: require('../../assets/recipes/chicken-avocado-salad-square.webp'),
    blurhash: 'LLHd~Z9H.TyD-5s-MyX8yDI;tnR%',
    squareBlurhash: 'LEHU2jD4~A?F}:$fIVtObEIrI=S#',
  },
  'three-cheese-toastie': {
    card: require('../../assets/recipes/three-cheese-toastie.webp'),
    square: require('../../assets/recipes/three-cheese-toastie-square.webp'),
    blurhash: 'LJN,VAlOB-NE*G5QEJNG4TsAw]R:',
    squareBlurhash: 'LKNmJwYLB7WR.QFvE0NF02V[a1jb',
  },
  'berry-acai-bowl': {
    card: require('../../assets/recipes/berry-acai-bowl.webp'),
    square: require('../../assets/recipes/berry-acai-bowl-square.webp'),
    blurhash: 'LjNllekC?^xFt7xatlOs%gniM{S4',
    squareBlurhash: 'LeNvJdof?^xFV[xFx]S$%$s:M{OY',
  },
  'runny-eggs-toast': {
    card: require('../../assets/recipes/runny-eggs-toast.webp'),
    square: require('../../assets/recipes/runny-eggs-toast-square.webp'),
    blurhash: 'LSNSJ{%30kxAtmVr#+Itp0Ips8jF',
    squareBlurhash: 'LONIvN-q0l$xF}Z#wHI[N#Ips8jH',
  },
  'tomato-mozzarella-gnocchi': {
    card: require('../../assets/recipes/tomato-mozzarella-gnocchi.webp'),
    square: require('../../assets/recipes/tomato-mozzarella-gnocchi-square.webp'),
    blurhash: 'LDI:5fAC0~Xm^#tO;3I:70R*xc$j',
    squareBlurhash: 'LDIydz645RkC~9%K+vIp6PTIxb-8',
  },
  'korean-fried-chicken': {
    card: require('../../assets/recipes/korean-fried-chicken.webp'),
    square: require('../../assets/recipes/korean-fried-chicken-square.webp'),
    blurhash: 'LEMX.2~p?^?Hv}WA#k]~tl%2g$-o',
    squareBlurhash: 'LEMr0o~V?^-p#ks*wb#R.9$*X.t6',
  },
  'chicken-birria-tacos': {
    card: require('../../assets/recipes/chicken-birria-tacos.webp'),
    square: require('../../assets/recipes/chicken-birria-tacos-square.webp'),
    blurhash: 'LjJufLTKYOo}.-XS-An~^2s:VYsm',
    squareBlurhash: 'LeKd@@pIPob^*eo}$3o0|?xaRPnO',
  },
  'blueberry-pancakes': {
    card: require('../../assets/recipes/blueberry-pancakes.webp'),
    square: require('../../assets/recipes/blueberry-pancakes-square.webp'),
    blurhash: 'LFJ%wW?^0~-:Ja^Ps*x@%isqM|Ek',
    squareBlurhash: 'LPKTlA%g5Rxucb$js8oI_4s:jHXS',
  },
  'seared-garlic-steak': {
    card: require('../../assets/recipes/seared-garlic-steak.webp'),
    square: require('../../assets/recipes/seared-garlic-steak-square.webp'),
    blurhash: 'LNJZ-,-pADxtvLa1D*xt_NWCsTRi',
    squareBlurhash: 'LIJ%F6=}Fx-:|=MxDjsk_N%N=|R%',
  },
  'cheesy-baked-penne': {
    card: require('../../assets/recipes/cheesy-baked-penne.webp'),
    square: require('../../assets/recipes/cheesy-baked-penne-square.webp'),
    blurhash: 'LSJG$R58IWWC-BxaR*s:04t2oaoe',
    squareBlurhash: 'LRKAN59wM|kq-Ws:S$j]0TawR*ni',
  },
  'chicken-egg-ramen': {
    card: require('../../assets/recipes/chicken-egg-ramen.webp'),
    square: require('../../assets/recipes/chicken-egg-ramen-square.webp'),
    blurhash: 'LLM$-qIUEN%MGat7?bjv80yD=|Rj',
    squareBlurhash: 'LNNSf.MxXT-p66tR?IoM3Z%g=|W=',
  },
  'prawn-fried-rice': {
    card: require('../../assets/recipes/prawn-fried-rice.webp'),
    square: require('../../assets/recipes/prawn-fried-rice-square.webp'),
    blurhash: 'LPN8ZqbItla~~9t6IqoJOt$~xaWo',
    squareBlurhash: 'LVNH#ss:t7Rl~As.ofs+El$$kCWB',
  },
  'butter-chicken': {
    card: require('../../assets/recipes/butter-chicken.webp'),
    square: require('../../assets/recipes/butter-chicken-square.webp'),
    blurhash: 'LPLC09~q%$ct^ibwxaJB=|O@kqf,',
    squareBlurhash: 'LSLesF~q%$pw=_S$s:I=-pO@Xmoh',
  },
  'grilled-chicken-skewers': {
    card: require('../../assets/recipes/grilled-chicken-skewers.webp'),
    square: require('../../assets/recipes/grilled-chicken-skewers-square.webp'),
    blurhash: 'LJI4;J.S_MaM=cIV%1t74:MxIAIU',
    squareBlurhash: 'LKHUa-?]_2-;v#IUVsM{O?%2%M-U',
  },
  'berry-french-toast': {
    card: require('../../assets/recipes/berry-french-toast.webp'),
    square: require('../../assets/recipes/berry-french-toast-square.webp'),
    blurhash: 'LTKI^mSdpc=v}[oJyCnO%2buNHIV',
    squareBlurhash: 'LMKIhg9^Tx-U}ao|t,M|?G-.R.R*',
  },
  'chicken-green-curry': {
    card: require('../../assets/recipes/chicken-green-curry.webp'),
    square: require('../../assets/recipes/chicken-green-curry-square.webp'),
    blurhash: 'LGGt+dRPH^S$]UZ~-UoOD99a-l%1',
    squareBlurhash: 'LLG[DYxDMf%1Vaac$*NM4ZD+s.xs',
  },
  'margherita-pizza': {
    card: require('../../assets/recipes/margherita-pizza.webp'),
    square: require('../../assets/recipes/margherita-pizza-square.webp'),
    blurhash: 'LKLpaHMcg5rX~q%MD%ofE3S5Mwt7',
    squareBlurhash: 'LLLWR.R4a#$f_N%2IAof9bRkR4xu',
  },
  'sticky-chicken-wings': {
    card: require('../../assets/recipes/sticky-chicken-wings.webp'),
    square: require('../../assets/recipes/sticky-chicken-wings-square.webp'),
    blurhash: 'LVJ~*[RkWAnjs:s9S2R.10W=S5s.',
    squareBlurhash: 'LFL2kmNJ;LM~-C-5xFRp0hI]-T^O',
  },
  'chicken-biryani': {
    card: require('../../assets/recipes/chicken-biryani.webp'),
    square: require('../../assets/recipes/chicken-biryani-square.webp'),
    blurhash: 'LNK0yW$M?aMy~o?tIqE3I[%MnlD+',
    squareBlurhash: 'LNJG[wwc-:IV~V?tNIIp9}x[oMIp',
  },
  'chocolate-lava-cake': {
    card: require('../../assets/recipes/chocolate-lava-cake.webp'),
    square: require('../../assets/recipes/chocolate-lava-cake-square.webp'),
    blurhash: 'LeI#cF_3%Mxa00t7xux]-;V@ofbc',
    squareBlurhash: 'LfJREi_3%Mxa00xa%Mx]?baet7kW',
  },
  'strawberry-cheesecake': {
    card: require('../../assets/recipes/strawberry-cheesecake.webp'),
    square: require('../../assets/recipes/strawberry-cheesecake-square.webp'),
    blurhash: 'LTI|OPK%9[kCK6?Ht7ni?^R,m,NF',
    squareBlurhash: 'LOI|XnAt5Rs:GH={t6s;?^D*m-NZ',
  },
};
