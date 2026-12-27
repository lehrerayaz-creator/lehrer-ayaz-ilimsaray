// Ray bağlantılarından geçerken kısa bir çift darbe. Web Audio ile yerel sentez.
DE.raySesi=function(ton,gurultu,hiz,tunel,fren){
  const v=Math.min(1,hiz/24),ara=.038+1.45/(hiz+6)
  for(const gecikme of [0,ara]){
    ton(91+28*v,.095,{tip:'sine',ses:.02+.04*v,kay:-42,gecikme})
    gurultu(.053,{frekans:740+540*v,q:1.2,ses:.015+.026*v,gecikme})
    if(tunel)ton(157,.21,{tip:'triangle',ses:.021,kay:-34,gecikme:gecikme+.17})
  }
  if(fren)gurultu(.37,{frekans:1900,q:2.2,ses:.03,atak:.07,supur:-540})
}
