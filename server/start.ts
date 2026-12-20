import {WebSocketServer} from 'ws';
import {serve} from './rooms';
serve(new WebSocketServer({host:'127.0.0.1',port:Number(process.env.PORT||8787),maxPayload:8192,perMessageDeflate:false}));
