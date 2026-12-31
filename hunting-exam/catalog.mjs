// Layout of the five Lower Saxony solution PDFs, July 2022.
export function parsePages(subject,pages){
  const questions=[];
  let current;
  for(const {lines,paths} of pages){
    const rows=[];
    for(const [x,y,text] of lines){
      if(y>770)continue;
      const last=rows.at(-1);
      if(last&&Math.abs(last.y-y)<1)last.text+=(x<97&&last.x>80?'':' ')+text;
      else rows.push({x,y,text});
    }
    // A square and two diagonal strokes for each checked box.
    // PDF drawing units are 0.24 pt, the baseline sits 1 pt above the bottom.
    for(const {x,y,text} of rows){
      const marks=paths.filter(a=>Math.abs(a[2][0]-300)<1&&Math.abs(a[2][1]*0.24+1-y)<0.8);
      const number=text.match(/^(\d+)\.\s+(.+)/);
      if(number&&x<80){
        current={number:Number(number[1]),data:[number[2]],solutions:[]};
        questions.push(current);
      }else if(marks.length&&current){
        if(marks.length===3)current.solutions.push(current.data.length);
        else if(marks.length!==1)throw Error('marks');
        current.data.push(text.replace(/^[a-z]\s*\)\s*/,''));
      }else if(x<80&&/^\d+\.\d/.test(text))current=null;
      else if(current)current.data[current.data.length-1]+=' '+text;
    }
  }
  if(questions[0]?.data.length===1)questions.shift();
  if(questions.length!==[0,417,549,513,449,576][subject]||
    questions.some(({number,data,solutions},i)=>number!==i+1||data.length<3||!solutions.length||solutions.length>2||data.some(s=>!s.trim())))throw Error('layout');
  return questions;
}

export async function readCatalog(file){
  const po=await import('../assets/shared/pdf-open.mjs');
  const lib=await po.pdfjs();
  const task=lib.getDocument(po.docParams({data:await file.arrayBuffer()}));
  try{
    const doc=await task.promise;
    const pages=[];
    for(let n=3;n<=doc.numPages;n++){
      const page=await doc.getPage(n);
      const ops=await page.getOperatorList();
      const paths=ops.argsArray.filter((_,j)=>ops.fnArray[j]===lib.OPS.constructPath);
      const lines=(await page.getTextContent()).items.filter(x=>x.str?.trim()).map(x=>[x.transform[4],x.transform[5],x.str.trim()]);
      pages.push({lines,paths});
      page.cleanup();
    }
    const subject=Number(pages[0].lines.map(l=>l[2]).join(' ').match(/Fachgebiet\s+([1-5])/)[1]);
    return {subject,questions:parsePages(subject,pages)};
  }finally{await task.destroy();}
}
