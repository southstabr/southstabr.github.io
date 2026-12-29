/**
 * Legal presentation catalogue.
 * This file contains selection policy only; it never owns essential document content.
 */
const isRecognisedDevice = context => ["handheld", "tablet", "computer"].includes(context.deviceClass);

export function createLegalExtensionDefinitions(kind){
  return [
    {
      id:"A1",group:"A",priority:92,informationValue:78,legibility:96,
      min:{width:1120,height:620},cost:{width:270,height:420},
      when:context=>isRecognisedDevice(context)&&context.deviceClass==="computer"&&context.interactionMode==="fine"&&context.orientation==="landscape"&&context.width>=1120&&context.viewportRatio>=1.05,
      stylesheet:"/assets/css/extensions/legal-wide-reading.css?v=20261229-heading-r1"
    },
    {
      id:"A2",group:"A",priority:78,informationValue:70,legibility:94,
      min:{width:720,height:520},cost:{width:180,height:320},
      when:context=>isRecognisedDevice(context)&&context.width>=720&&context.height>=520&&(context.interactionMode==="coarse"||context.width<1120),
      stylesheet:"/assets/css/extensions/legal-medium-reading.css?v=20261229-heading-r1"
    },
    {
      id:"B1",group:"B",priority:72,informationValue:74,legibility:96,
      min:{width:760,height:480},cost:{width:220,height:260},
      when:context=>isRecognisedDevice(context)&&kind==="terms"&&context.width>=760&&context.height>=480,
      stylesheet:"/assets/css/extensions/terms-catalogue.css?v=20261228-editorial-r2"
    },
    {
      id:"B2",group:"B",priority:72,informationValue:72,legibility:96,
      min:{width:760,height:480},cost:{width:220,height:260},
      when:context=>isRecognisedDevice(context)&&kind==="privacy"&&context.width>=760&&context.height>=480,
      stylesheet:"/assets/css/extensions/privacy-data.css?v=20261228-editorial-r2"
    }
  ];
}
