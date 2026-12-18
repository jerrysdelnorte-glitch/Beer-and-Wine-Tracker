import {createSign} from 'node:crypto';
const sources={beer:['1eNv-OBJB4SxKA1CIRqhBOBkuMFyiDCna53wE6ppqRos',"'Invoice Lines'!A1:Q10001"],wine:['1r1NZ8GU_SBVL7yMNKc28Y3oBPBgCBK_Vc7gOSGbzcT4',"'Combined Invoices'!A1:N10001"]};
const b64=(x:object)=>Buffer.from(JSON.stringify(x)).toString('base64url');
export async function sheetRows(kind:'beer'|'wine'){
 const email=process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL, key=process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g,'\n');
 if(!email||!key)throw Error('Configure Google service account credentials in Vercel');
 const now=Math.floor(Date.now()/1000), head=b64({alg:'RS256',typ:'JWT'}), body=b64({iss:email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+300});
 const unsigned=head+'.'+body;const jwt=unsigned+'.'+createSign('RSA-SHA256').update(unsigned).sign(key,'base64url');
 const auth=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),cache:'no-store'});
 if(!auth.ok)throw Error('Google authentication failed ('+auth.status+')');const {access_token}=await auth.json();
 const [id,range]=sources[kind];const response=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,{headers:{Authorization:'Bearer '+access_token},cache:'no-store'});
 if(!response.ok)throw Error('Google Sheets read failed ('+response.status+'). Check API enablement and Viewer sharing.');const data=await response.json();if(!Array.isArray(data.values)||data.values.length>=10001)throw Error('Sheet empty or exceeds import limit');return data.values;
}
