import normal from '@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf?url';
import italic from '@expo-google-fonts/roboto/400Regular_Italic/Roboto_400Regular_Italic.ttf?url';
import bold from '@expo-google-fonts/roboto/700Bold/Roboto_700Bold.ttf?url';
import boldItalic from '@expo-google-fonts/roboto/700Bold_Italic/Roboto_700Bold_Italic.ttf?url';

export const robotoFiles=[normal,bold,italic,boldItalic];
const descriptors=robotoFiles.map((url,i)=>({url,weight:i%2?'700':'400',style:i>1?'italic':'normal'}));
export const robotoCss=descriptors.map(({url,weight,style})=>
  '@font-face{font-family:Roboto;src:url("'+url+'") format("truetype");font-weight:'+weight+';font-style:'+style+'}').join('\n');

let ready:Promise<void>|undefined;
export function loadRoboto(){
  ready??=Promise.all(descriptors.map(async ({url,weight,style})=>{
    const font=new FontFace('Roboto','url("'+url+'")',{weight,style});
    document.fonts.add(await font.load());
  })).then(()=>{}).catch(error=>{ready=undefined;throw error;});
  return ready;
}
