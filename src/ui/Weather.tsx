import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions, AccessibilityInfo } from 'react-native';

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
    {night && <Animated.View style={{position:'absolute',bottom:-h*.15,left:-w*.2,backgroundColor:'#b8cad71a',width:w*1.35,height:h*.48,borderRadius:h,
      transform:[{translateX:mist.interpolate({inputRange:[0,1],outputRange:[-w*.17,w*.14]})}]}}/>}
  </View>;
}
