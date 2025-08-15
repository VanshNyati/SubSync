import React from 'react';
import { SafeAreaView, StatusBar, View } from 'react-native';
import AssVideoPlayer from '../components/AssVideoPlayer';

export default function HomeScreen() {
  return (
    <SafeAreaView style={{ flex:1, backgroundColor:'#000' }}>
      <StatusBar barStyle="light-content" />
      <View style={{ flex:1 }}>
        <AssVideoPlayer />
      </View>
    </SafeAreaView>
  );
}
