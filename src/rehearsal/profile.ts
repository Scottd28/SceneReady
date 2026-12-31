// Only the app-owned copy may be removed. Never pass the original library asset to remove().
export async function saveProfile(
  name:string, previous:string, picked:string|undefined,
  copy:(uri:string)=>Promise<string>,
  commit:(change:{name:string;photo:string})=>void,
  remove:(filename:string)=>void,
){
  const trimmed=name.trim();
  if(!trimmed) throw new Error('Enter a display name.');
  const photo=picked===undefined ? previous : picked ? await copy(picked) : '';
  try {
    commit({name:trimmed,photo});
  } catch(error) {
    if(photo && photo!==previous) remove(photo);
    throw error;
  }
  if(previous && previous!==photo) remove(previous);
}
