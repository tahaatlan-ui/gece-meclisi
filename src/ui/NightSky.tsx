import {useEffect,useRef} from 'react';
import {Animated,Easing,View} from 'react-native';

export function NightSky(){
  const drift=useRef(new Animated.Value(0)).current;
  const gleam=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const wave=(v:Animated.Value,duration:number)=>Animated.loop(Animated.sequence([1,0].map(toValue=>
      Animated.timing(v,{toValue,duration,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}))));
    const a=wave(drift,38000),b=wave(gleam,1600);
    a.start();b.start();return ()=>{a.stop();b.stop()};
  },[drift,gleam]);
  return <View pointerEvents="none" style={{position:'absolute',top:1,left:155,right:180,height:38,overflow:'hidden'}}>
    {Array.from({length:15},(_,i)=><Animated.View key={i} style={{position:'absolute',backgroundColor:'#fef8da',width:i%2+1,height:i%2+1,borderRadius:1,left:(i*29%99+'%') as `${number}%`,top:i*11%31,opacity:gleam.interpolate({inputRange:[0,1],outputRange:i%2?[.12,.86]:[.7,.19]})}}/>)}
    <Animated.Text style={{fontSize:23,color:'#fff3bd',textShadowRadius:8,textShadowColor:'#fff4bb',transform:[{translateX:drift.interpolate({inputRange:[0,1],outputRange:[9,85]})},{translateY:drift.interpolate({inputRange:[0,.5,1],outputRange:[7,0,4]})}]}}>☾</Animated.Text>
  </View>;
}
