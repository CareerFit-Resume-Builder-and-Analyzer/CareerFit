(function(){
  const frame=document.getElementById('resumePreview');
  const name=document.getElementById('templateName');
  const label=document.getElementById('selectedTemplateLabel');
  const button=document.getElementById('downloadButton');
  let selected='1';
  try{const saved=sessionStorage.getItem('careerFitSelectedTemplate');if(saved){const match=String(saved).match(/([1-6])/);if(match)selected=match[1];}}catch(e){}
  const templateTitle='Template '+selected;
  name.textContent=templateTitle;
  label.textContent=templateTitle;
  frame.src='../template_selection/templates/template%20'+selected+'.html';
  button.addEventListener('click',function(){
    try{if(frame.contentWindow){frame.contentWindow.focus();frame.contentWindow.print();return;}}catch(e){}
    window.print();
  });
})();