import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions, AccessibilityInfo } from 'react-native';

// Saydam başlangıçlı, dalgalı alfa geçişi. Kenarlar ekran dışında kalır.
const hazeTexture={uri:'data:image/png;base64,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'};
export function Weather({mode,night,low}:{mode:number;night:boolean;low:boolean}) {
  const {width:w,height:h} = useWindowDimensions();
  const phase = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const mist = useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    let alive = true;
    const loop = Animated.loop(Animated.timing(phase,{toValue:1,duration:mode===1?950:7200,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    const haze=Animated.loop(Animated.sequence([1,0].map(toValue=>Animated.timing(mist,{toValue,duration:9000,useNativeDriver:true,isInteraction:false}))));
    const lightning=Animated.loop(Animated.sequence([
      Animated.delay(14700),
      Animated.timing(flash,{toValue:.12,duration:130,useNativeDriver:true,isInteraction:false}),
      Animated.timing(flash,{toValue:0,duration:600,useNativeDriver:true,isInteraction:false})
    ]));
    const apply=(reduced:boolean)=>{
      if(!alive)return;
      for(const a of [loop,haze,lightning]){a.stop();a.reset();}
      flash.setValue(0);
      if(!reduced){loop.start();haze.start();if(mode===1 && !low)lightning.start();}
    };
    AccessibilityInfo.isReduceMotionEnabled().then(apply).catch(()=>{});
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',apply);
    return ()=>{alive=false;sub.remove();loop.stop();haze.stop();lightning.stop();};
  },[mode,low]);
  const rain=mode===1, snow=mode===2;
  const motion=phase.interpolate({inputRange:[0,1],outputRange:[0,h]});
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}>
    {[0,1].map(layer=><Animated.View key={layer} style={{position:'absolute',top:-h,left:-30,width:w+60,height:h*2,
      transform:[{translateY:motion},{translateX:phase.interpolate({inputRange:[0,.5,1],outputRange:[0,layer?22:-20,0]})}]}}>
      {Array.from({length:low?20:54},(_,i)=>[0,1].map(copy=>
        <View key={i+'-'+copy} style={{position:'absolute',left:(w+60)*((i*.618+layer*.23)%1),top:h*(copy+(i*.391+layer*.11)%1),
          width:rain?1:snow?3:7,height:rain?13:4,borderRadius:2,opacity:layer ? .55 : .29,
          backgroundColor:rain?'#a6c9f5':snow?'#fffaff':i%2?'#c47d29':'#da4827',transform:[{rotate:rain?'8deg':i*47+'deg'}]}}/>))}
    </Animated.View>)}
    {rain && !low && <Animated.View style={[StyleSheet.absoluteFill,{opacity:flash,backgroundColor:'#dae5ff'}]}/>}
    {night && <Animated.Image source={hazeTexture} resizeMode="stretch" fadeDuration={0}
      style={{position:'absolute',bottom:-h*.02,left:-w*.22,width:w*1.44,height:h*.60,
        transform:[{translateX:mist.interpolate({inputRange:[0,1],outputRange:[-w*.15,w*.15]})}]}}/>}
  </View>;
}
