import {afterEach,expect,it,vi} from 'vitest';
import {NowClient} from './index';

afterEach(()=>{vi.unstubAllGlobals();});
const denied=()=>Response.json({code:'UNAUTHORIZED',message:'Sesión caducada'},{status:401});
function mobile(){
 const set=vi.fn(async()=>{});
 const api=new NowClient('',{get:async()=>({accessToken:'old',refreshToken:'refresh'}),set});
 return {api,set};
}

it('keeps credentials on a temporary outage during refresh',async()=>{
 const {api,set}=mobile();
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(denied()).mockRejectedValueOnce(new Error('offline')));
 await expect(api.request('/v1/radar')).rejects.toThrow('offline');
 expect(set).not.toHaveBeenCalled();
});
it('discards credentials after an explicit refresh rejection',async()=>{
 const {api,set}=mobile();
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(denied()).mockResolvedValueOnce(denied()));
 await expect(api.request('/v1/radar')).rejects.toMatchObject({status:401});
 expect(set).toHaveBeenCalledWith(null);
});
it('refreshes an expired session before revoking it at logout',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(denied()).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({ok:true}));
 vi.stubGlobal('fetch',fetch);
 await new NowClient().logout();
 expect(fetch.mock.calls.map(call=>call[0])).toEqual(['/v1/auth/logout','/v1/auth/refresh','/v1/auth/logout']);
});
