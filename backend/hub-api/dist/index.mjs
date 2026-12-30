import{createRequire as ___cr}from'node:module';import{fileURLToPath as ___f}from'node:url';import{dirname as ___d}from'node:path';const require=___cr(import.meta.url);const __filename=___f(import.meta.url);const __dirname=___d(import.meta.url);

// index.mjs
import { createHash as createHash5, createHmac as createHmac3, randomBytes as randomBytes2, randomUUID, scrypt as scryptCallback, timingSafeEqual as timingSafeEqual3 } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { promisify } from "node:util";

// node_modules/@neondatabase/serverless/index.mjs
var Ro = Object.create;
var Ie = Object.defineProperty;
var Lo = Object.getOwnPropertyDescriptor;
var Bo = Object.getOwnPropertyNames;
var Fo = Object.getPrototypeOf;
var Mo = Object.prototype.hasOwnProperty;
var ko = (r, e, t) => e in r ? Ie(r, e, { enumerable: true, configurable: true, writable: true, value: t }) : r[e] = t;
var a = (r, e) => Ie(r, "name", { value: e, configurable: true });
var K = (r, e, t) => () => {
  if (t) throw t[0];
  try {
    return r && (e = r(r = 0)), e;
  } catch (n) {
    throw t = [n], n;
  }
};
var T = (r, e) => () => {
  try {
    return e || r((e = { exports: {} }).exports, e), e.exports;
  } catch (t) {
    throw e = 0, t;
  }
};
var se = (r, e) => {
  for (var t in e) Ie(r, t, { get: e[t], enumerable: true });
};
var Dn = (r, e, t, n) => {
  if (e && typeof e == "object" || typeof e == "function") for (let i of Bo(e)) !Mo.call(r, i) && i !== t && Ie(r, i, { get: () => e[i], enumerable: !(n = Lo(e, i)) || n.enumerable });
  return r;
};
var we = (r, e, t) => (t = r != null ? Ro(Fo(r)) : {}, Dn(e || !r || !r.__esModule ? Ie(t, "default", { value: r, enumerable: true }) : t, r));
var O = (r) => Dn(Ie({}, "__esModule", { value: true }), r);
var E = (r, e, t) => ko(r, typeof e != "symbol" ? e + "" : e, t);
var Nn = T((lt) => {
  "use strict";
  h();
  lt.byteLength = Uo;
  lt.toByteArray = Qo;
  lt.fromByteArray = Wo;
  var le = [], X = [], Oo = typeof Uint8Array < "u" ? Uint8Array : Array, qt = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (Ae = 0, Qn = qt.length; Ae < Qn; ++Ae) le[Ae] = qt[Ae], X[qt.charCodeAt(Ae)] = Ae;
  var Ae, Qn;
  X[45] = 62;
  X[95] = 63;
  function qn(r) {
    var e = r.length;
    if (e % 4 > 0) throw new Error("Invalid string. Length must be a multiple of 4");
    var t = r.indexOf("=");
    t === -1 && (t = e);
    var n = t === e ? 0 : 4 - t % 4;
    return [t, n];
  }
  a(qn, "getLens");
  function Uo(r) {
    var e = qn(r), t = e[0], n = e[1];
    return (t + n) * 3 / 4 - n;
  }
  a(Uo, "byteLength");
  function Do(r, e, t) {
    return (e + t) * 3 / 4 - t;
  }
  a(Do, "_byteLength");
  function Qo(r) {
    var e, t = qn(r), n = t[0], i = t[1], s = new Oo(Do(r, n, i)), o = 0, u = i > 0 ? n - 4 : n, c;
    for (c = 0; c < u; c += 4) e = X[r.charCodeAt(c)] << 18 | X[r.charCodeAt(c + 1)] << 12 | X[r.charCodeAt(c + 2)] << 6 | X[r.charCodeAt(
      c + 3
    )], s[o++] = e >> 16 & 255, s[o++] = e >> 8 & 255, s[o++] = e & 255;
    return i === 2 && (e = X[r.charCodeAt(c)] << 2 | X[r.charCodeAt(
      c + 1
    )] >> 4, s[o++] = e & 255), i === 1 && (e = X[r.charCodeAt(c)] << 10 | X[r.charCodeAt(c + 1)] << 4 | X[r.charCodeAt(c + 2)] >> 2, s[o++] = e >> 8 & 255, s[o++] = e & 255), s;
  }
  a(Qo, "toByteArray");
  function qo(r) {
    return le[r >> 18 & 63] + le[r >> 12 & 63] + le[r >> 6 & 63] + le[r & 63];
  }
  a(qo, "tripletToBase64");
  function No(r, e, t) {
    for (var n, i = [], s = e; s < t; s += 3) n = (r[s] << 16 & 16711680) + (r[s + 1] << 8 & 65280) + (r[s + 2] & 255), i.push(qo(n));
    return i.join("");
  }
  a(No, "encodeChunk");
  function Wo(r) {
    for (var e, t = r.length, n = t % 3, i = [], s = 16383, o = 0, u = t - n; o < u; o += s) i.push(No(r, o, o + s > u ? u : o + s));
    return n === 1 ? (e = r[t - 1], i.push(le[e >> 2] + le[e << 4 & 63] + "==")) : n === 2 && (e = (r[t - 2] << 8) + r[t - 1], i.push(le[e >> 10] + le[e >> 4 & 63] + le[e << 2 & 63] + "=")), i.join("");
  }
  a(Wo, "fromByteArray");
});
var Wn = T((Nt) => {
  h();
  Nt.read = function(r, e, t, n, i) {
    var s, o, u = i * 8 - n - 1, c = (1 << u) - 1, l = c >> 1, f = -7, m = t ? i - 1 : 0, g = t ? -1 : 1, w = r[e + m];
    for (m += g, s = w & (1 << -f) - 1, w >>= -f, f += u; f > 0; s = s * 256 + r[e + m], m += g, f -= 8) ;
    for (o = s & (1 << -f) - 1, s >>= -f, f += n; f > 0; o = o * 256 + r[e + m], m += g, f -= 8) ;
    if (s === 0) s = 1 - l;
    else {
      if (s === c) return o ? NaN : (w ? -1 : 1) * (1 / 0);
      o = o + Math.pow(2, n), s = s - l;
    }
    return (w ? -1 : 1) * o * Math.pow(2, s - n);
  };
  Nt.write = function(r, e, t, n, i, s) {
    var o, u, c, l = s * 8 - i - 1, f = (1 << l) - 1, m = f >> 1, g = i === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0, w = n ? 0 : s - 1, S = n ? 1 : -1, k = e < 0 || e === 0 && 1 / e < 0 ? 1 : 0;
    for (e = Math.abs(e), isNaN(e) || e === 1 / 0 ? (u = isNaN(e) ? 1 : 0, o = f) : (o = Math.floor(Math.log(e) / Math.LN2), e * (c = Math.pow(2, -o)) < 1 && (o--, c *= 2), o + m >= 1 ? e += g / c : e += g * Math.pow(2, 1 - m), e * c >= 2 && (o++, c /= 2), o + m >= f ? (u = 0, o = f) : o + m >= 1 ? (u = (e * c - 1) * Math.pow(2, i), o = o + m) : (u = e * Math.pow(2, m - 1) * Math.pow(2, i), o = 0)); i >= 8; r[t + w] = u & 255, w += S, u /= 256, i -= 8) ;
    for (o = o << i | u, l += i; l > 0; r[t + w] = o & 255, w += S, o /= 256, l -= 8) ;
    r[t + w - S] |= k * 128;
  };
});
var si = T((Be) => {
  "use strict";
  h();
  var Wt = Nn(), Re = Wn(), Hn = typeof Symbol == "function" && typeof Symbol.for == "function" ? Symbol.for("nodejs.util.inspect.custom") : null;
  Be.Buffer = p;
  Be.SlowBuffer = Vo;
  Be.INSPECT_MAX_BYTES = 50;
  var ft = 2147483647;
  Be.kMaxLength = ft;
  p.TYPED_ARRAY_SUPPORT = Ho();
  !p.TYPED_ARRAY_SUPPORT && typeof console < "u" && typeof console.error == "function" && console.error("This browser lacks typed array (Uint8Array) support which is required by `buffer` v5.x. Use `buffer` v4.x if you require old browser support.");
  function Ho() {
    try {
      let r = new Uint8Array(1), e = { foo: a(function() {
        return 42;
      }, "foo") };
      return Object.setPrototypeOf(e, Uint8Array.prototype), Object.setPrototypeOf(r, e), r.foo() === 42;
    } catch {
      return false;
    }
  }
  a(Ho, "typedArraySupport");
  Object.defineProperty(p.prototype, "parent", { enumerable: true, get: a(function() {
    if (p.isBuffer(this)) return this.buffer;
  }, "get") });
  Object.defineProperty(p.prototype, "offset", { enumerable: true, get: a(function() {
    if (p.isBuffer(
      this
    )) return this.byteOffset;
  }, "get") });
  function pe(r) {
    if (r > ft) throw new RangeError('The value "' + r + '" is invalid for option "size"');
    let e = new Uint8Array(r);
    return Object.setPrototypeOf(e, p.prototype), e;
  }
  a(pe, "createBuffer");
  function p(r, e, t) {
    if (typeof r == "number") {
      if (typeof e == "string") throw new TypeError(
        'The "string" argument must be of type string. Received type number'
      );
      return Gt(r);
    }
    return Kn(r, e, t);
  }
  a(p, "Buffer");
  p.poolSize = 8192;
  function Kn(r, e, t) {
    if (typeof r == "string") return $o(r, e);
    if (ArrayBuffer.isView(r)) return Go(r);
    if (r == null) throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof r);
    if (fe(r, ArrayBuffer) || r && fe(r.buffer, ArrayBuffer) || typeof SharedArrayBuffer < "u" && (fe(r, SharedArrayBuffer) || r && fe(
      r.buffer,
      SharedArrayBuffer
    ))) return jt(r, e, t);
    if (typeof r == "number") throw new TypeError('The "value" argument must not be of type number. Received type number');
    let n = r.valueOf && r.valueOf();
    if (n != null && n !== r) return p.from(n, e, t);
    let i = Ko(r);
    if (i) return i;
    if (typeof Symbol < "u" && Symbol.toPrimitive != null && typeof r[Symbol.toPrimitive] == "function") return p.from(r[Symbol.toPrimitive]("string"), e, t);
    throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof r);
  }
  a(Kn, "from");
  p.from = function(r, e, t) {
    return Kn(r, e, t);
  };
  Object.setPrototypeOf(
    p.prototype,
    Uint8Array.prototype
  );
  Object.setPrototypeOf(p, Uint8Array);
  function Vn(r) {
    if (typeof r != "number") throw new TypeError(
      '"size" argument must be of type number'
    );
    if (r < 0) throw new RangeError('The value "' + r + '" is invalid for option "size"');
  }
  a(Vn, "assertSize");
  function jo(r, e, t) {
    return Vn(r), r <= 0 ? pe(r) : e !== void 0 ? typeof t == "string" ? pe(r).fill(e, t) : pe(r).fill(e) : pe(r);
  }
  a(jo, "alloc");
  p.alloc = function(r, e, t) {
    return jo(r, e, t);
  };
  function Gt(r) {
    return Vn(r), pe(r < 0 ? 0 : Kt(r) | 0);
  }
  a(Gt, "allocUnsafe");
  p.allocUnsafe = function(r) {
    return Gt(
      r
    );
  };
  p.allocUnsafeSlow = function(r) {
    return Gt(r);
  };
  function $o(r, e) {
    if ((typeof e != "string" || e === "") && (e = "utf8"), !p.isEncoding(e)) throw new TypeError("Unknown encoding: " + e);
    let t = zn(r, e) | 0, n = pe(t), i = n.write(
      r,
      e
    );
    return i !== t && (n = n.slice(0, i)), n;
  }
  a($o, "fromString");
  function Ht(r) {
    let e = r.length < 0 ? 0 : Kt(r.length) | 0, t = pe(e);
    for (let n = 0; n < e; n += 1) t[n] = r[n] & 255;
    return t;
  }
  a(Ht, "fromArrayLike");
  function Go(r) {
    if (fe(r, Uint8Array)) {
      let e = new Uint8Array(r);
      return jt(e.buffer, e.byteOffset, e.byteLength);
    }
    return Ht(r);
  }
  a(Go, "fromArrayView");
  function jt(r, e, t) {
    if (e < 0 || r.byteLength < e) throw new RangeError('"offset" is outside of buffer bounds');
    if (r.byteLength < e + (t || 0)) throw new RangeError('"length" is outside of buffer bounds');
    let n;
    return e === void 0 && t === void 0 ? n = new Uint8Array(r) : t === void 0 ? n = new Uint8Array(r, e) : n = new Uint8Array(
      r,
      e,
      t
    ), Object.setPrototypeOf(n, p.prototype), n;
  }
  a(jt, "fromArrayBuffer");
  function Ko(r) {
    if (p.isBuffer(r)) {
      let e = Kt(r.length) | 0, t = pe(e);
      return t.length === 0 || r.copy(t, 0, 0, e), t;
    }
    if (r.length !== void 0) return typeof r.length != "number" || zt(r.length) ? pe(0) : Ht(r);
    if (r.type === "Buffer" && Array.isArray(r.data)) return Ht(r.data);
  }
  a(Ko, "fromObject");
  function Kt(r) {
    if (r >= ft) throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + ft.toString(16) + " bytes");
    return r | 0;
  }
  a(Kt, "checked");
  function Vo(r) {
    return +r != r && (r = 0), p.alloc(+r);
  }
  a(Vo, "SlowBuffer");
  p.isBuffer = a(function(e) {
    return e != null && e._isBuffer === true && e !== p.prototype;
  }, "isBuffer");
  p.compare = a(function(e, t) {
    if (fe(e, Uint8Array) && (e = p.from(e, e.offset, e.byteLength)), fe(t, Uint8Array) && (t = p.from(t, t.offset, t.byteLength)), !p.isBuffer(e) || !p.isBuffer(t)) throw new TypeError(
      'The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array'
    );
    if (e === t) return 0;
    let n = e.length, i = t.length;
    for (let s = 0, o = Math.min(n, i); s < o; ++s) if (e[s] !== t[s]) {
      n = e[s], i = t[s];
      break;
    }
    return n < i ? -1 : i < n ? 1 : 0;
  }, "compare");
  p.isEncoding = a(function(e) {
    switch (String(e).toLowerCase()) {
      case "hex":
      case "utf8":
      case "utf-8":
      case "ascii":
      case "latin1":
      case "binary":
      case "base64":
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return true;
      default:
        return false;
    }
  }, "isEncoding");
  p.concat = a(function(e, t) {
    if (!Array.isArray(e)) throw new TypeError(
      '"list" argument must be an Array of Buffers'
    );
    if (e.length === 0) return p.alloc(0);
    let n;
    if (t === void 0)
      for (t = 0, n = 0; n < e.length; ++n) t += e[n].length;
    let i = p.allocUnsafe(t), s = 0;
    for (n = 0; n < e.length; ++n) {
      let o = e[n];
      if (fe(o, Uint8Array)) s + o.length > i.length ? (p.isBuffer(o) || (o = p.from(o)), o.copy(i, s)) : Uint8Array.prototype.set.call(i, o, s);
      else if (p.isBuffer(o)) o.copy(i, s);
      else throw new TypeError('"list" argument must be an Array of Buffers');
      s += o.length;
    }
    return i;
  }, "concat");
  function zn(r, e) {
    if (p.isBuffer(r)) return r.length;
    if (ArrayBuffer.isView(r) || fe(r, ArrayBuffer)) return r.byteLength;
    if (typeof r != "string") throw new TypeError(
      'The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof r
    );
    let t = r.length, n = arguments.length > 2 && arguments[2] === true;
    if (!n && t === 0) return 0;
    let i = false;
    for (; ; ) switch (e) {
      case "ascii":
      case "latin1":
      case "binary":
        return t;
      case "utf8":
      case "utf-8":
        return $t(r).length;
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return t * 2;
      case "hex":
        return t >>> 1;
      case "base64":
        return ii(r).length;
      default:
        if (i) return n ? -1 : $t(r).length;
        e = ("" + e).toLowerCase(), i = true;
    }
  }
  a(zn, "byteLength");
  p.byteLength = zn;
  function zo(r, e, t) {
    let n = false;
    if ((e === void 0 || e < 0) && (e = 0), e > this.length || ((t === void 0 || t > this.length) && (t = this.length), t <= 0) || (t >>>= 0, e >>>= 0, t <= e)) return "";
    for (r || (r = "utf8"); ; ) switch (r) {
      case "hex":
        return sa(this, e, t);
      case "utf8":
      case "utf-8":
        return Zn(this, e, t);
      case "ascii":
        return na(this, e, t);
      case "latin1":
      case "binary":
        return ia(
          this,
          e,
          t
        );
      case "base64":
        return ta(this, e, t);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return oa(
          this,
          e,
          t
        );
      default:
        if (n) throw new TypeError("Unknown encoding: " + r);
        r = (r + "").toLowerCase(), n = true;
    }
  }
  a(
    zo,
    "slowToString"
  );
  p.prototype._isBuffer = true;
  function Ce(r, e, t) {
    let n = r[e];
    r[e] = r[t], r[t] = n;
  }
  a(Ce, "swap");
  p.prototype.swap16 = a(function() {
    let e = this.length;
    if (e % 2 !== 0) throw new RangeError("Buffer size must be a multiple of 16-bits");
    for (let t = 0; t < e; t += 2) Ce(this, t, t + 1);
    return this;
  }, "swap16");
  p.prototype.swap32 = a(function() {
    let e = this.length;
    if (e % 4 !== 0) throw new RangeError("Buffer size must be a multiple of 32-bits");
    for (let t = 0; t < e; t += 4) Ce(this, t, t + 3), Ce(this, t + 1, t + 2);
    return this;
  }, "swap32");
  p.prototype.swap64 = a(
    function() {
      let e = this.length;
      if (e % 8 !== 0) throw new RangeError("Buffer size must be a multiple of 64-bits");
      for (let t = 0; t < e; t += 8) Ce(this, t, t + 7), Ce(this, t + 1, t + 6), Ce(this, t + 2, t + 5), Ce(this, t + 3, t + 4);
      return this;
    },
    "swap64"
  );
  p.prototype.toString = a(function() {
    let e = this.length;
    return e === 0 ? "" : arguments.length === 0 ? Zn(
      this,
      0,
      e
    ) : zo.apply(this, arguments);
  }, "toString");
  p.prototype.toLocaleString = p.prototype.toString;
  p.prototype.equals = a(function(e) {
    if (!p.isBuffer(e)) throw new TypeError("Argument must be a Buffer");
    return this === e ? true : p.compare(this, e) === 0;
  }, "equals");
  p.prototype.inspect = a(function() {
    let e = "", t = Be.INSPECT_MAX_BYTES;
    return e = this.toString("hex", 0, t).replace(/(.{2})/g, "$1 ").trim(), this.length > t && (e += " ... "), "<Buffer " + e + ">";
  }, "inspect");
  Hn && (p.prototype[Hn] = p.prototype.inspect);
  p.prototype.compare = a(function(e, t, n, i, s) {
    if (fe(e, Uint8Array) && (e = p.from(e, e.offset, e.byteLength)), !p.isBuffer(e)) throw new TypeError('The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof e);
    if (t === void 0 && (t = 0), n === void 0 && (n = e ? e.length : 0), i === void 0 && (i = 0), s === void 0 && (s = this.length), t < 0 || n > e.length || i < 0 || s > this.length) throw new RangeError("out of range index");
    if (i >= s && t >= n) return 0;
    if (i >= s) return -1;
    if (t >= n) return 1;
    if (t >>>= 0, n >>>= 0, i >>>= 0, s >>>= 0, this === e) return 0;
    let o = s - i, u = n - t, c = Math.min(o, u), l = this.slice(
      i,
      s
    ), f = e.slice(t, n);
    for (let m = 0; m < c; ++m) if (l[m] !== f[m]) {
      o = l[m], u = f[m];
      break;
    }
    return o < u ? -1 : u < o ? 1 : 0;
  }, "compare");
  function Yn(r, e, t, n, i) {
    if (r.length === 0) return -1;
    if (typeof t == "string" ? (n = t, t = 0) : t > 2147483647 ? t = 2147483647 : t < -2147483648 && (t = -2147483648), t = +t, zt(t) && (t = i ? 0 : r.length - 1), t < 0 && (t = r.length + t), t >= r.length) {
      if (i) return -1;
      t = r.length - 1;
    } else if (t < 0) if (i) t = 0;
    else return -1;
    if (typeof e == "string" && (e = p.from(
      e,
      n
    )), p.isBuffer(e)) return e.length === 0 ? -1 : jn(r, e, t, n, i);
    if (typeof e == "number") return e = e & 255, typeof Uint8Array.prototype.indexOf == "function" ? i ? Uint8Array.prototype.indexOf.call(r, e, t) : Uint8Array.prototype.lastIndexOf.call(r, e, t) : jn(r, [e], t, n, i);
    throw new TypeError("val must be string, number or Buffer");
  }
  a(Yn, "bidirectionalIndexOf");
  function jn(r, e, t, n, i) {
    let s = 1, o = r.length, u = e.length;
    if (n !== void 0 && (n = String(n).toLowerCase(), n === "ucs2" || n === "ucs-2" || n === "utf16le" || n === "utf-16le")) {
      if (r.length < 2 || e.length < 2) return -1;
      s = 2, o /= 2, u /= 2, t /= 2;
    }
    function c(f, m) {
      return s === 1 ? f[m] : f.readUInt16BE(m * s);
    }
    a(c, "read");
    let l;
    if (i) {
      let f = -1;
      for (l = t; l < o; l++) if (c(r, l) === c(e, f === -1 ? 0 : l - f)) {
        if (f === -1 && (f = l), l - f + 1 === u) return f * s;
      } else f !== -1 && (l -= l - f), f = -1;
    } else for (t + u > o && (t = o - u), l = t; l >= 0; l--) {
      let f = true;
      for (let m = 0; m < u; m++) if (c(r, l + m) !== c(e, m)) {
        f = false;
        break;
      }
      if (f) return l;
    }
    return -1;
  }
  a(jn, "arrayIndexOf");
  p.prototype.includes = a(function(e, t, n) {
    return this.indexOf(
      e,
      t,
      n
    ) !== -1;
  }, "includes");
  p.prototype.indexOf = a(function(e, t, n) {
    return Yn(this, e, t, n, true);
  }, "indexOf");
  p.prototype.lastIndexOf = a(function(e, t, n) {
    return Yn(this, e, t, n, false);
  }, "lastIndexOf");
  function Yo(r, e, t, n) {
    t = Number(t) || 0;
    let i = r.length - t;
    n ? (n = Number(n), n > i && (n = i)) : n = i;
    let s = e.length;
    n > s / 2 && (n = s / 2);
    let o;
    for (o = 0; o < n; ++o) {
      let u = parseInt(e.substr(o * 2, 2), 16);
      if (zt(u)) return o;
      r[t + o] = u;
    }
    return o;
  }
  a(Yo, "hexWrite");
  function Zo(r, e, t, n) {
    return ht($t(e, r.length - t), r, t, n);
  }
  a(Zo, "utf8Write");
  function Jo(r, e, t, n) {
    return ht(la(e), r, t, n);
  }
  a(
    Jo,
    "asciiWrite"
  );
  function Xo(r, e, t, n) {
    return ht(ii(e), r, t, n);
  }
  a(Xo, "base64Write");
  function ea(r, e, t, n) {
    return ht(
      fa(e, r.length - t),
      r,
      t,
      n
    );
  }
  a(ea, "ucs2Write");
  p.prototype.write = a(function(e, t, n, i) {
    if (t === void 0) i = "utf8", n = this.length, t = 0;
    else if (n === void 0 && typeof t == "string") i = t, n = this.length, t = 0;
    else if (isFinite(t))
      t = t >>> 0, isFinite(n) ? (n = n >>> 0, i === void 0 && (i = "utf8")) : (i = n, n = void 0);
    else throw new Error("Buffer.write(string, encoding, offset[, length]) is no longer supported");
    let s = this.length - t;
    if ((n === void 0 || n > s) && (n = s), e.length > 0 && (n < 0 || t < 0) || t > this.length) throw new RangeError("Attempt to write outside buffer bounds");
    i || (i = "utf8");
    let o = false;
    for (; ; ) switch (i) {
      case "hex":
        return Yo(this, e, t, n);
      case "utf8":
      case "utf-8":
        return Zo(this, e, t, n);
      case "ascii":
      case "latin1":
      case "binary":
        return Jo(this, e, t, n);
      case "base64":
        return Xo(this, e, t, n);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return ea(this, e, t, n);
      default:
        if (o) throw new TypeError("Unknown encoding: " + i);
        i = ("" + i).toLowerCase(), o = true;
    }
  }, "write");
  p.prototype.toJSON = a(function() {
    return { type: "Buffer", data: Array.prototype.slice.call(this._arr || this, 0) };
  }, "toJSON");
  function ta(r, e, t) {
    return e === 0 && t === r.length ? Wt.fromByteArray(r) : Wt.fromByteArray(r.slice(e, t));
  }
  a(ta, "base64Slice");
  function Zn(r, e, t) {
    t = Math.min(r.length, t);
    let n = [], i = e;
    for (; i < t; ) {
      let s = r[i], o = null, u = s > 239 ? 4 : s > 223 ? 3 : s > 191 ? 2 : 1;
      if (i + u <= t) {
        let c, l, f, m;
        switch (u) {
          case 1:
            s < 128 && (o = s);
            break;
          case 2:
            c = r[i + 1], (c & 192) === 128 && (m = (s & 31) << 6 | c & 63, m > 127 && (o = m));
            break;
          case 3:
            c = r[i + 1], l = r[i + 2], (c & 192) === 128 && (l & 192) === 128 && (m = (s & 15) << 12 | (c & 63) << 6 | l & 63, m > 2047 && (m < 55296 || m > 57343) && (o = m));
            break;
          case 4:
            c = r[i + 1], l = r[i + 2], f = r[i + 3], (c & 192) === 128 && (l & 192) === 128 && (f & 192) === 128 && (m = (s & 15) << 18 | (c & 63) << 12 | (l & 63) << 6 | f & 63, m > 65535 && m < 1114112 && (o = m));
        }
      }
      o === null ? (o = 65533, u = 1) : o > 65535 && (o -= 65536, n.push(o >>> 10 & 1023 | 55296), o = 56320 | o & 1023), n.push(o), i += u;
    }
    return ra(n);
  }
  a(Zn, "utf8Slice");
  var $n = 4096;
  function ra(r) {
    let e = r.length;
    if (e <= $n) return String.fromCharCode.apply(String, r);
    let t = "", n = 0;
    for (; n < e; ) t += String.fromCharCode.apply(String, r.slice(n, n += $n));
    return t;
  }
  a(ra, "decodeCodePointsArray");
  function na(r, e, t) {
    let n = "";
    t = Math.min(r.length, t);
    for (let i = e; i < t; ++i) n += String.fromCharCode(r[i] & 127);
    return n;
  }
  a(na, "asciiSlice");
  function ia(r, e, t) {
    let n = "";
    t = Math.min(r.length, t);
    for (let i = e; i < t; ++i) n += String.fromCharCode(r[i]);
    return n;
  }
  a(ia, "latin1Slice");
  function sa(r, e, t) {
    let n = r.length;
    (!e || e < 0) && (e = 0), (!t || t < 0 || t > n) && (t = n);
    let i = "";
    for (let s = e; s < t; ++s) i += ha[r[s]];
    return i;
  }
  a(sa, "hexSlice");
  function oa(r, e, t) {
    let n = r.slice(e, t), i = "";
    for (let s = 0; s < n.length - 1; s += 2) i += String.fromCharCode(n[s] + n[s + 1] * 256);
    return i;
  }
  a(oa, "utf16leSlice");
  p.prototype.slice = a(function(e, t) {
    let n = this.length;
    e = ~~e, t = t === void 0 ? n : ~~t, e < 0 ? (e += n, e < 0 && (e = 0)) : e > n && (e = n), t < 0 ? (t += n, t < 0 && (t = 0)) : t > n && (t = n), t < e && (t = e);
    let i = this.subarray(e, t);
    return Object.setPrototypeOf(i, p.prototype), i;
  }, "slice");
  function U(r, e, t) {
    if (r % 1 !== 0 || r < 0) throw new RangeError("offset is not uint");
    if (r + e > t) throw new RangeError("Trying to access beyond buffer length");
  }
  a(U, "checkOffset");
  p.prototype.readUintLE = p.prototype.readUIntLE = a(
    function(e, t, n) {
      e = e >>> 0, t = t >>> 0, n || U(e, t, this.length);
      let i = this[e], s = 1, o = 0;
      for (; ++o < t && (s *= 256); ) i += this[e + o] * s;
      return i;
    },
    "readUIntLE"
  );
  p.prototype.readUintBE = p.prototype.readUIntBE = a(function(e, t, n) {
    e = e >>> 0, t = t >>> 0, n || U(
      e,
      t,
      this.length
    );
    let i = this[e + --t], s = 1;
    for (; t > 0 && (s *= 256); ) i += this[e + --t] * s;
    return i;
  }, "readUIntBE");
  p.prototype.readUint8 = p.prototype.readUInt8 = a(
    function(e, t) {
      return e = e >>> 0, t || U(e, 1, this.length), this[e];
    },
    "readUInt8"
  );
  p.prototype.readUint16LE = p.prototype.readUInt16LE = a(function(e, t) {
    return e = e >>> 0, t || U(
      e,
      2,
      this.length
    ), this[e] | this[e + 1] << 8;
  }, "readUInt16LE");
  p.prototype.readUint16BE = p.prototype.readUInt16BE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 2, this.length), this[e] << 8 | this[e + 1];
  }, "readUInt16BE");
  p.prototype.readUint32LE = p.prototype.readUInt32LE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), (this[e] | this[e + 1] << 8 | this[e + 2] << 16) + this[e + 3] * 16777216;
  }, "readUInt32LE");
  p.prototype.readUint32BE = p.prototype.readUInt32BE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), this[e] * 16777216 + (this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3]);
  }, "readUInt32BE");
  p.prototype.readBigUInt64LE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = t + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24, s = this[++e] + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + n * 2 ** 24;
    return BigInt(i) + (BigInt(s) << BigInt(32));
  }, "readBigUInt64LE"));
  p.prototype.readBigUInt64BE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = t * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e], s = this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + n;
    return (BigInt(i) << BigInt(
      32
    )) + BigInt(s);
  }, "readBigUInt64BE"));
  p.prototype.readIntLE = a(function(e, t, n) {
    e = e >>> 0, t = t >>> 0, n || U(
      e,
      t,
      this.length
    );
    let i = this[e], s = 1, o = 0;
    for (; ++o < t && (s *= 256); ) i += this[e + o] * s;
    return s *= 128, i >= s && (i -= Math.pow(2, 8 * t)), i;
  }, "readIntLE");
  p.prototype.readIntBE = a(function(e, t, n) {
    e = e >>> 0, t = t >>> 0, n || U(e, t, this.length);
    let i = t, s = 1, o = this[e + --i];
    for (; i > 0 && (s *= 256); ) o += this[e + --i] * s;
    return s *= 128, o >= s && (o -= Math.pow(2, 8 * t)), o;
  }, "readIntBE");
  p.prototype.readInt8 = a(function(e, t) {
    return e = e >>> 0, t || U(e, 1, this.length), this[e] & 128 ? (255 - this[e] + 1) * -1 : this[e];
  }, "readInt8");
  p.prototype.readInt16LE = a(function(e, t) {
    e = e >>> 0, t || U(
      e,
      2,
      this.length
    );
    let n = this[e] | this[e + 1] << 8;
    return n & 32768 ? n | 4294901760 : n;
  }, "readInt16LE");
  p.prototype.readInt16BE = a(function(e, t) {
    e = e >>> 0, t || U(e, 2, this.length);
    let n = this[e + 1] | this[e] << 8;
    return n & 32768 ? n | 4294901760 : n;
  }, "readInt16BE");
  p.prototype.readInt32LE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), this[e] | this[e + 1] << 8 | this[e + 2] << 16 | this[e + 3] << 24;
  }, "readInt32LE");
  p.prototype.readInt32BE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), this[e] << 24 | this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3];
  }, "readInt32BE");
  p.prototype.readBigInt64LE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = this[e + 4] + this[e + 5] * 2 ** 8 + this[e + 6] * 2 ** 16 + (n << 24);
    return (BigInt(i) << BigInt(
      32
    )) + BigInt(t + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24);
  }, "readBigInt64LE"));
  p.prototype.readBigInt64BE = be(a(function(e) {
    e = e >>> 0, Le(e, "offset");
    let t = this[e], n = this[e + 7];
    (t === void 0 || n === void 0) && We(e, this.length - 8);
    let i = (t << 24) + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e];
    return (BigInt(i) << BigInt(32)) + BigInt(
      this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + n
    );
  }, "readBigInt64BE"));
  p.prototype.readFloatLE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), Re.read(this, e, true, 23, 4);
  }, "readFloatLE");
  p.prototype.readFloatBE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 4, this.length), Re.read(this, e, false, 23, 4);
  }, "readFloatBE");
  p.prototype.readDoubleLE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 8, this.length), Re.read(this, e, true, 52, 8);
  }, "readDoubleLE");
  p.prototype.readDoubleBE = a(function(e, t) {
    return e = e >>> 0, t || U(e, 8, this.length), Re.read(
      this,
      e,
      false,
      52,
      8
    );
  }, "readDoubleBE");
  function V(r, e, t, n, i, s) {
    if (!p.isBuffer(r)) throw new TypeError('"buffer" argument must be a Buffer instance');
    if (e > i || e < s) throw new RangeError('"value" argument is out of bounds');
    if (t + n > r.length) throw new RangeError("Index out of range");
  }
  a(V, "checkInt");
  p.prototype.writeUintLE = p.prototype.writeUIntLE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, n = n >>> 0, !i) {
      let u = Math.pow(2, 8 * n) - 1;
      V(
        this,
        e,
        t,
        n,
        u,
        0
      );
    }
    let s = 1, o = 0;
    for (this[t] = e & 255; ++o < n && (s *= 256); ) this[t + o] = e / s & 255;
    return t + n;
  }, "writeUIntLE");
  p.prototype.writeUintBE = p.prototype.writeUIntBE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, n = n >>> 0, !i) {
      let u = Math.pow(2, 8 * n) - 1;
      V(this, e, t, n, u, 0);
    }
    let s = n - 1, o = 1;
    for (this[t + s] = e & 255; --s >= 0 && (o *= 256); ) this[t + s] = e / o & 255;
    return t + n;
  }, "writeUIntBE");
  p.prototype.writeUint8 = p.prototype.writeUInt8 = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 1, 255, 0), this[t] = e & 255, t + 1;
  }, "writeUInt8");
  p.prototype.writeUint16LE = p.prototype.writeUInt16LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 65535, 0), this[t] = e & 255, this[t + 1] = e >>> 8, t + 2;
  }, "writeUInt16LE");
  p.prototype.writeUint16BE = p.prototype.writeUInt16BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 65535, 0), this[t] = e >>> 8, this[t + 1] = e & 255, t + 2;
  }, "writeUInt16BE");
  p.prototype.writeUint32LE = p.prototype.writeUInt32LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      4294967295,
      0
    ), this[t + 3] = e >>> 24, this[t + 2] = e >>> 16, this[t + 1] = e >>> 8, this[t] = e & 255, t + 4;
  }, "writeUInt32LE");
  p.prototype.writeUint32BE = p.prototype.writeUInt32BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      4294967295,
      0
    ), this[t] = e >>> 24, this[t + 1] = e >>> 16, this[t + 2] = e >>> 8, this[t + 3] = e & 255, t + 4;
  }, "writeUInt32BE");
  function Jn(r, e, t, n, i) {
    ni(e, n, i, r, t, 7);
    let s = Number(e & BigInt(4294967295));
    r[t++] = s, s = s >> 8, r[t++] = s, s = s >> 8, r[t++] = s, s = s >> 8, r[t++] = s;
    let o = Number(e >> BigInt(32) & BigInt(4294967295));
    return r[t++] = o, o = o >> 8, r[t++] = o, o = o >> 8, r[t++] = o, o = o >> 8, r[t++] = o, t;
  }
  a(Jn, "wrtBigUInt64LE");
  function Xn(r, e, t, n, i) {
    ni(e, n, i, r, t, 7);
    let s = Number(e & BigInt(4294967295));
    r[t + 7] = s, s = s >> 8, r[t + 6] = s, s = s >> 8, r[t + 5] = s, s = s >> 8, r[t + 4] = s;
    let o = Number(e >> BigInt(32) & BigInt(4294967295));
    return r[t + 3] = o, o = o >> 8, r[t + 2] = o, o = o >> 8, r[t + 1] = o, o = o >> 8, r[t] = o, t + 8;
  }
  a(Xn, "wrtBigUInt64BE");
  p.prototype.writeBigUInt64LE = be(a(function(e, t = 0) {
    return Jn(this, e, t, BigInt(0), BigInt("0xffffffffffffffff"));
  }, "writeBigUInt64LE"));
  p.prototype.writeBigUInt64BE = be(a(function(e, t = 0) {
    return Xn(this, e, t, BigInt(0), BigInt(
      "0xffffffffffffffff"
    ));
  }, "writeBigUInt64BE"));
  p.prototype.writeIntLE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, !i) {
      let c = Math.pow(2, 8 * n - 1);
      V(this, e, t, n, c - 1, -c);
    }
    let s = 0, o = 1, u = 0;
    for (this[t] = e & 255; ++s < n && (o *= 256); )
      e < 0 && u === 0 && this[t + s - 1] !== 0 && (u = 1), this[t + s] = (e / o >> 0) - u & 255;
    return t + n;
  }, "writeIntLE");
  p.prototype.writeIntBE = a(function(e, t, n, i) {
    if (e = +e, t = t >>> 0, !i) {
      let c = Math.pow(2, 8 * n - 1);
      V(this, e, t, n, c - 1, -c);
    }
    let s = n - 1, o = 1, u = 0;
    for (this[t + s] = e & 255; --s >= 0 && (o *= 256); ) e < 0 && u === 0 && this[t + s + 1] !== 0 && (u = 1), this[t + s] = (e / o >> 0) - u & 255;
    return t + n;
  }, "writeIntBE");
  p.prototype.writeInt8 = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 1, 127, -128), e < 0 && (e = 255 + e + 1), this[t] = e & 255, t + 1;
  }, "writeInt8");
  p.prototype.writeInt16LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 32767, -32768), this[t] = e & 255, this[t + 1] = e >>> 8, t + 2;
  }, "writeInt16LE");
  p.prototype.writeInt16BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(this, e, t, 2, 32767, -32768), this[t] = e >>> 8, this[t + 1] = e & 255, t + 2;
  }, "writeInt16BE");
  p.prototype.writeInt32LE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      2147483647,
      -2147483648
    ), this[t] = e & 255, this[t + 1] = e >>> 8, this[t + 2] = e >>> 16, this[t + 3] = e >>> 24, t + 4;
  }, "writeInt32LE");
  p.prototype.writeInt32BE = a(function(e, t, n) {
    return e = +e, t = t >>> 0, n || V(
      this,
      e,
      t,
      4,
      2147483647,
      -2147483648
    ), e < 0 && (e = 4294967295 + e + 1), this[t] = e >>> 24, this[t + 1] = e >>> 16, this[t + 2] = e >>> 8, this[t + 3] = e & 255, t + 4;
  }, "writeInt32BE");
  p.prototype.writeBigInt64LE = be(a(function(e, t = 0) {
    return Jn(this, e, t, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
  }, "writeBigInt64LE"));
  p.prototype.writeBigInt64BE = be(
    a(function(e, t = 0) {
      return Xn(this, e, t, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
    }, "writeBigInt64BE")
  );
  function ei(r, e, t, n, i, s) {
    if (t + n > r.length) throw new RangeError("Index out of range");
    if (t < 0) throw new RangeError("Index out of range");
  }
  a(ei, "checkIEEE754");
  function ti(r, e, t, n, i) {
    return e = +e, t = t >>> 0, i || ei(r, e, t, 4, 34028234663852886e22, -34028234663852886e22), Re.write(r, e, t, n, 23, 4), t + 4;
  }
  a(
    ti,
    "writeFloat"
  );
  p.prototype.writeFloatLE = a(function(e, t, n) {
    return ti(this, e, t, true, n);
  }, "writeFloatLE");
  p.prototype.writeFloatBE = a(function(e, t, n) {
    return ti(this, e, t, false, n);
  }, "writeFloatBE");
  function ri(r, e, t, n, i) {
    return e = +e, t = t >>> 0, i || ei(r, e, t, 8, 17976931348623157e292, -17976931348623157e292), Re.write(
      r,
      e,
      t,
      n,
      52,
      8
    ), t + 8;
  }
  a(ri, "writeDouble");
  p.prototype.writeDoubleLE = a(function(e, t, n) {
    return ri(this, e, t, true, n);
  }, "writeDoubleLE");
  p.prototype.writeDoubleBE = a(function(e, t, n) {
    return ri(this, e, t, false, n);
  }, "writeDoubleBE");
  p.prototype.copy = a(function(e, t, n, i) {
    if (!p.isBuffer(e)) throw new TypeError("argument should be a Buffer");
    if (n || (n = 0), !i && i !== 0 && (i = this.length), t >= e.length && (t = e.length), t || (t = 0), i > 0 && i < n && (i = n), i === n || e.length === 0 || this.length === 0) return 0;
    if (t < 0) throw new RangeError("targetStart out of bounds");
    if (n < 0 || n >= this.length) throw new RangeError("Index out of range");
    if (i < 0) throw new RangeError("sourceEnd out of bounds");
    i > this.length && (i = this.length), e.length - t < i - n && (i = e.length - t + n);
    let s = i - n;
    return this === e && typeof Uint8Array.prototype.copyWithin == "function" ? this.copyWithin(t, n, i) : Uint8Array.prototype.set.call(e, this.subarray(n, i), t), s;
  }, "copy");
  p.prototype.fill = a(function(e, t, n, i) {
    if (typeof e == "string") {
      if (typeof t == "string" ? (i = t, t = 0, n = this.length) : typeof n == "string" && (i = n, n = this.length), i !== void 0 && typeof i != "string") throw new TypeError("encoding must be a string");
      if (typeof i == "string" && !p.isEncoding(i)) throw new TypeError(
        "Unknown encoding: " + i
      );
      if (e.length === 1) {
        let o = e.charCodeAt(0);
        (i === "utf8" && o < 128 || i === "latin1") && (e = o);
      }
    } else typeof e == "number" ? e = e & 255 : typeof e == "boolean" && (e = Number(e));
    if (t < 0 || this.length < t || this.length < n) throw new RangeError("Out of range index");
    if (n <= t) return this;
    t = t >>> 0, n = n === void 0 ? this.length : n >>> 0, e || (e = 0);
    let s;
    if (typeof e == "number") for (s = t; s < n; ++s) this[s] = e;
    else {
      let o = p.isBuffer(e) ? e : p.from(
        e,
        i
      ), u = o.length;
      if (u === 0) throw new TypeError('The value "' + e + '" is invalid for argument "value"');
      for (s = 0; s < n - t; ++s) this[s + t] = o[s % u];
    }
    return this;
  }, "fill");
  var Pe = {};
  function Vt(r, e, t) {
    var n;
    Pe[r] = (n = class extends t {
      constructor() {
        super(), Object.defineProperty(this, "message", { value: e.apply(this, arguments), writable: true, configurable: true }), this.name = `${this.name} [${r}]`, this.stack, delete this.name;
      }
      get code() {
        return r;
      }
      set code(s) {
        Object.defineProperty(
          this,
          "code",
          { configurable: true, enumerable: true, value: s, writable: true }
        );
      }
      toString() {
        return `${this.name} [${r}]: ${this.message}`;
      }
    }, a(n, "NodeError"), n);
  }
  a(Vt, "E");
  Vt("ERR_BUFFER_OUT_OF_BOUNDS", function(r) {
    return r ? `${r} is outside of buffer bounds` : "Attempt to access memory outside buffer bounds";
  }, RangeError);
  Vt(
    "ERR_INVALID_ARG_TYPE",
    function(r, e) {
      return `The "${r}" argument must be of type number. Received type ${typeof e}`;
    },
    TypeError
  );
  Vt("ERR_OUT_OF_RANGE", function(r, e, t) {
    let n = `The value of "${r}" is out of range.`, i = t;
    return Number.isInteger(t) && Math.abs(t) > 2 ** 32 ? i = Gn(String(t)) : typeof t == "bigint" && (i = String(
      t
    ), (t > BigInt(2) ** BigInt(32) || t < -(BigInt(2) ** BigInt(32))) && (i = Gn(i)), i += "n"), n += ` It must be ${e}. Received ${i}`, n;
  }, RangeError);
  function Gn(r) {
    let e = "", t = r.length, n = r[0] === "-" ? 1 : 0;
    for (; t >= n + 4; t -= 3) e = `_${r.slice(t - 3, t)}${e}`;
    return `${r.slice(0, t)}${e}`;
  }
  a(Gn, "addNumericalSeparator");
  function aa(r, e, t) {
    Le(e, "offset"), (r[e] === void 0 || r[e + t] === void 0) && We(e, r.length - (t + 1));
  }
  a(aa, "checkBounds");
  function ni(r, e, t, n, i, s) {
    if (r > t || r < e) {
      let o = typeof e == "bigint" ? "n" : "", u;
      throw s > 3 ? e === 0 || e === BigInt(0) ? u = `>= 0${o} and < 2${o} ** ${(s + 1) * 8}${o}` : u = `>= -(2${o} ** ${(s + 1) * 8 - 1}${o}) and < 2 ** ${(s + 1) * 8 - 1}${o}` : u = `>= ${e}${o} and <= ${t}${o}`, new Pe.ERR_OUT_OF_RANGE("value", u, r);
    }
    aa(n, i, s);
  }
  a(ni, "checkIntBI");
  function Le(r, e) {
    if (typeof r != "number") throw new Pe.ERR_INVALID_ARG_TYPE(e, "number", r);
  }
  a(Le, "validateNumber");
  function We(r, e, t) {
    throw Math.floor(r) !== r ? (Le(r, t), new Pe.ERR_OUT_OF_RANGE(t || "offset", "an integer", r)) : e < 0 ? new Pe.ERR_BUFFER_OUT_OF_BOUNDS() : new Pe.ERR_OUT_OF_RANGE(t || "offset", `>= ${t ? 1 : 0} and <= ${e}`, r);
  }
  a(We, "boundsError");
  var ua = /[^+/0-9A-Za-z-_]/g;
  function ca(r) {
    if (r = r.split("=")[0], r = r.trim().replace(ua, ""), r.length < 2) return "";
    for (; r.length % 4 !== 0; ) r = r + "=";
    return r;
  }
  a(ca, "base64clean");
  function $t(r, e) {
    e = e || 1 / 0;
    let t, n = r.length, i = null, s = [];
    for (let o = 0; o < n; ++o) {
      if (t = r.charCodeAt(o), t > 55295 && t < 57344) {
        if (!i) {
          if (t > 56319) {
            (e -= 3) > -1 && s.push(239, 191, 189);
            continue;
          } else if (o + 1 === n) {
            (e -= 3) > -1 && s.push(239, 191, 189);
            continue;
          }
          i = t;
          continue;
        }
        if (t < 56320) {
          (e -= 3) > -1 && s.push(239, 191, 189), i = t;
          continue;
        }
        t = (i - 55296 << 10 | t - 56320) + 65536;
      } else i && (e -= 3) > -1 && s.push(239, 191, 189);
      if (i = null, t < 128) {
        if ((e -= 1) < 0) break;
        s.push(t);
      } else if (t < 2048) {
        if ((e -= 2) < 0) break;
        s.push(t >> 6 | 192, t & 63 | 128);
      } else if (t < 65536) {
        if ((e -= 3) < 0) break;
        s.push(t >> 12 | 224, t >> 6 & 63 | 128, t & 63 | 128);
      } else if (t < 1114112) {
        if ((e -= 4) < 0) break;
        s.push(t >> 18 | 240, t >> 12 & 63 | 128, t >> 6 & 63 | 128, t & 63 | 128);
      } else throw new Error("Invalid code point");
    }
    return s;
  }
  a($t, "utf8ToBytes");
  function la(r) {
    let e = [];
    for (let t = 0; t < r.length; ++t) e.push(r.charCodeAt(t) & 255);
    return e;
  }
  a(
    la,
    "asciiToBytes"
  );
  function fa(r, e) {
    let t, n, i, s = [];
    for (let o = 0; o < r.length && !((e -= 2) < 0); ++o) t = r.charCodeAt(
      o
    ), n = t >> 8, i = t % 256, s.push(i), s.push(n);
    return s;
  }
  a(fa, "utf16leToBytes");
  function ii(r) {
    return Wt.toByteArray(
      ca(r)
    );
  }
  a(ii, "base64ToBytes");
  function ht(r, e, t, n) {
    let i;
    for (i = 0; i < n && !(i + t >= e.length || i >= r.length); ++i)
      e[i + t] = r[i];
    return i;
  }
  a(ht, "blitBuffer");
  function fe(r, e) {
    return r instanceof e || r != null && r.constructor != null && r.constructor.name != null && r.constructor.name === e.name;
  }
  a(fe, "isInstance");
  function zt(r) {
    return r !== r;
  }
  a(zt, "numberIsNaN");
  var ha = (function() {
    let r = "0123456789abcdef", e = new Array(256);
    for (let t = 0; t < 16; ++t) {
      let n = t * 16;
      for (let i = 0; i < 16; ++i) e[n + i] = r[t] + r[i];
    }
    return e;
  })();
  function be(r) {
    return typeof BigInt > "u" ? pa : r;
  }
  a(be, "defineBigIntMethod");
  function pa() {
    throw new Error("BigInt not supported");
  }
  a(pa, "BufferBigIntNotDefined");
});
var b;
var x;
var v;
var d;
var y;
var h = K(() => {
  "use strict";
  b = globalThis, x = globalThis.setImmediate ?? ((r) => setTimeout(r, 0)), v = globalThis.clearImmediate ?? ((r) => clearTimeout(r)), d = typeof globalThis.Buffer == "function" && typeof globalThis.Buffer.allocUnsafe == "function" ? globalThis.Buffer : si().Buffer, y = globalThis.process ?? {};
  y.env ?? (y.env = {});
  try {
    y.nextTick(() => {
    });
  } catch {
    let e = Promise.resolve();
    y.nextTick = e.then.bind(e);
  }
});
var ve = T((Af, Xt) => {
  "use strict";
  h();
  var Fe = typeof Reflect == "object" ? Reflect : null, yi = Fe && typeof Fe.apply == "function" ? Fe.apply : a(function(e, t, n) {
    return Function.prototype.apply.call(e, t, n);
  }, "ReflectApply"), bt;
  Fe && typeof Fe.ownKeys == "function" ? bt = Fe.ownKeys : Object.getOwnPropertySymbols ? bt = a(function(e) {
    return Object.getOwnPropertyNames(e).concat(Object.getOwnPropertySymbols(e));
  }, "ReflectOwnKeys") : bt = a(function(e) {
    return Object.getOwnPropertyNames(e);
  }, "ReflectOwnKeys");
  function Pa(r) {
    console && console.warn && console.warn(r);
  }
  a(
    Pa,
    "ProcessEmitWarning"
  );
  var gi = Number.isNaN || a(function(e) {
    return e !== e;
  }, "NumberIsNaN");
  function P() {
    P.init.call(this);
  }
  a(P, "EventEmitter");
  Xt.exports = P;
  Xt.exports.once = Fa;
  P.EventEmitter = P;
  P.prototype._events = void 0;
  P.prototype._eventsCount = 0;
  P.prototype._maxListeners = void 0;
  var mi = 10;
  function xt(r) {
    if (typeof r != "function") throw new TypeError('The "listener" argument must be of type Function. Received type ' + typeof r);
  }
  a(xt, "checkListener");
  Object.defineProperty(P, "defaultMaxListeners", { enumerable: true, get: a(function() {
    return mi;
  }, "get"), set: a(
    function(r) {
      if (typeof r != "number" || r < 0 || gi(r)) throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received ' + r + ".");
      mi = r;
    },
    "set"
  ) });
  P.init = function() {
    (this._events === void 0 || this._events === Object.getPrototypeOf(this)._events) && (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0), this._maxListeners = this._maxListeners || void 0;
  };
  P.prototype.setMaxListeners = a(function(e) {
    if (typeof e != "number" || e < 0 || gi(e)) throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received ' + e + ".");
    return this._maxListeners = e, this;
  }, "setMaxListeners");
  function wi(r) {
    return r._maxListeners === void 0 ? P.defaultMaxListeners : r._maxListeners;
  }
  a(wi, "_getMaxListeners");
  P.prototype.getMaxListeners = a(function() {
    return wi(this);
  }, "getMaxListeners");
  P.prototype.emit = a(function(e) {
    for (var t = [], n = 1; n < arguments.length; n++) t.push(arguments[n]);
    var i = e === "error", s = this._events;
    if (s !== void 0) i = i && s.error === void 0;
    else if (!i) return false;
    if (i) {
      var o;
      if (t.length > 0 && (o = t[0]), o instanceof Error) throw o;
      var u = new Error("Unhandled error." + (o ? " (" + o.message + ")" : ""));
      throw u.context = o, u;
    }
    var c = s[e];
    if (c === void 0) return false;
    if (typeof c == "function") yi(c, this, t);
    else for (var l = c.length, f = Ei(c, l), n = 0; n < l; ++n) yi(f[n], this, t);
    return true;
  }, "emit");
  function bi(r, e, t, n) {
    var i, s, o;
    if (xt(
      t
    ), s = r._events, s === void 0 ? (s = r._events = /* @__PURE__ */ Object.create(null), r._eventsCount = 0) : (s.newListener !== void 0 && (r.emit("newListener", e, t.listener ? t.listener : t), s = r._events), o = s[e]), o === void 0) o = s[e] = t, ++r._eventsCount;
    else if (typeof o == "function" ? o = s[e] = n ? [t, o] : [o, t] : n ? o.unshift(t) : o.push(t), i = wi(r), i > 0 && o.length > i && !o.warned) {
      o.warned = true;
      var u = new Error("Possible EventEmitter memory leak detected. " + o.length + " " + String(e) + " listeners added. Use emitter.setMaxListeners() to increase limit");
      u.name = "MaxListenersExceededWarning", u.emitter = r, u.type = e, u.count = o.length, Pa(u);
    }
    return r;
  }
  a(bi, "_addListener");
  P.prototype.addListener = a(function(e, t) {
    return bi(this, e, t, false);
  }, "addListener");
  P.prototype.on = P.prototype.addListener;
  P.prototype.prependListener = a(function(e, t) {
    return bi(this, e, t, true);
  }, "prependListener");
  function Ra() {
    if (!this.fired) return this.target.removeListener(this.type, this.wrapFn), this.fired = true, arguments.length === 0 ? this.listener.call(this.target) : this.listener.apply(this.target, arguments);
  }
  a(Ra, "onceWrapper");
  function xi(r, e, t) {
    var n = {
      fired: false,
      wrapFn: void 0,
      target: r,
      type: e,
      listener: t
    }, i = Ra.bind(n);
    return i.listener = t, n.wrapFn = i, i;
  }
  a(xi, "_onceWrap");
  P.prototype.once = a(function(e, t) {
    return xt(t), this.on(e, xi(this, e, t)), this;
  }, "once");
  P.prototype.prependOnceListener = a(function(e, t) {
    return xt(t), this.prependListener(e, xi(this, e, t)), this;
  }, "prependOnceListener");
  P.prototype.removeListener = a(function(e, t) {
    var n, i, s, o, u;
    if (xt(t), i = this._events, i === void 0) return this;
    if (n = i[e], n === void 0) return this;
    if (n === t || n.listener === t) --this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : (delete i[e], i.removeListener && this.emit("removeListener", e, n.listener || t));
    else if (typeof n != "function") {
      for (s = -1, o = n.length - 1; o >= 0; o--) if (n[o] === t || n[o].listener === t) {
        u = n[o].listener, s = o;
        break;
      }
      if (s < 0) return this;
      s === 0 ? n.shift() : La(n, s), n.length === 1 && (i[e] = n[0]), i.removeListener !== void 0 && this.emit("removeListener", e, u || t);
    }
    return this;
  }, "removeListener");
  P.prototype.off = P.prototype.removeListener;
  P.prototype.removeAllListeners = a(function(e) {
    var t, n, i;
    if (n = this._events, n === void 0) return this;
    if (n.removeListener === void 0) return arguments.length === 0 ? (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0) : n[e] !== void 0 && (--this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : delete n[e]), this;
    if (arguments.length === 0) {
      var s = Object.keys(n), o;
      for (i = 0; i < s.length; ++i) o = s[i], o !== "removeListener" && this.removeAllListeners(
        o
      );
      return this.removeAllListeners("removeListener"), this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0, this;
    }
    if (t = n[e], typeof t == "function") this.removeListener(e, t);
    else if (t !== void 0) for (i = t.length - 1; i >= 0; i--) this.removeListener(e, t[i]);
    return this;
  }, "removeAllListeners");
  function vi(r, e, t) {
    var n = r._events;
    if (n === void 0) return [];
    var i = n[e];
    return i === void 0 ? [] : typeof i == "function" ? t ? [i.listener || i] : [i] : t ? Ba(i) : Ei(i, i.length);
  }
  a(vi, "_listeners");
  P.prototype.listeners = a(function(e) {
    return vi(this, e, true);
  }, "listeners");
  P.prototype.rawListeners = a(function(e) {
    return vi(this, e, false);
  }, "rawListeners");
  P.listenerCount = function(r, e) {
    return typeof r.listenerCount == "function" ? r.listenerCount(e) : Si.call(r, e);
  };
  P.prototype.listenerCount = Si;
  function Si(r) {
    var e = this._events;
    if (e !== void 0) {
      var t = e[r];
      if (typeof t == "function")
        return 1;
      if (t !== void 0) return t.length;
    }
    return 0;
  }
  a(Si, "listenerCount");
  P.prototype.eventNames = a(function() {
    return this._eventsCount > 0 ? bt(this._events) : [];
  }, "eventNames");
  function Ei(r, e) {
    for (var t = new Array(e), n = 0; n < e; ++n) t[n] = r[n];
    return t;
  }
  a(Ei, "arrayClone");
  function La(r, e) {
    for (; e + 1 < r.length; e++) r[e] = r[e + 1];
    r.pop();
  }
  a(La, "spliceOne");
  function Ba(r) {
    for (var e = new Array(r.length), t = 0; t < e.length; ++t) e[t] = r[t].listener || r[t];
    return e;
  }
  a(Ba, "unwrapListeners");
  function Fa(r, e) {
    return new Promise(function(t, n) {
      function i(o) {
        r.removeListener(e, s), n(o);
      }
      a(i, "errorListener");
      function s() {
        typeof r.removeListener == "function" && r.removeListener("error", i), t([].slice.call(arguments));
      }
      a(s, "resolver"), Ai(r, e, s, { once: true }), e !== "error" && Ma(r, i, { once: true });
    });
  }
  a(Fa, "once");
  function Ma(r, e, t) {
    typeof r.on == "function" && Ai(r, "error", e, t);
  }
  a(
    Ma,
    "addErrorHandlerIfEventEmitter"
  );
  function Ai(r, e, t, n) {
    if (typeof r.on == "function") n.once ? r.once(e, t) : r.on(e, t);
    else if (typeof r.addEventListener == "function") r.addEventListener(e, a(function i(s) {
      n.once && r.removeEventListener(e, i), t(s);
    }, "wrapListener"));
    else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type ' + typeof r);
  }
  a(Ai, "eventTargetAgnosticAddListener");
});
var Ti = {};
se(Ti, { Socket: () => de, isIP: () => ka });
function ka(r) {
  return 0;
}
var _i;
var Ci;
var A;
var de;
var Ge = K(() => {
  "use strict";
  h();
  _i = we(ve(), 1);
  a(ka, "isIP");
  Ci = /^[^.]+\./, A = class A2 extends _i.EventEmitter {
    constructor() {
      super(...arguments);
      E(this, "opts", {});
      E(this, "connecting", false);
      E(this, "pending", true);
      E(
        this,
        "writable",
        true
      );
      E(this, "encrypted", false);
      E(this, "authorized", false);
      E(this, "destroyed", false);
      E(this, "ws", null);
      E(this, "writeBuffer");
      E(this, "tlsState", 0);
      E(this, "tlsRead");
      E(this, "tlsWrite");
    }
    static get poolQueryViaFetch() {
      return A2.opts.poolQueryViaFetch ?? A2.defaults.poolQueryViaFetch;
    }
    static set poolQueryViaFetch(t) {
      A2.opts.poolQueryViaFetch = t;
    }
    static get fetchEndpoint() {
      return A2.opts.fetchEndpoint ?? A2.defaults.fetchEndpoint;
    }
    static set fetchEndpoint(t) {
      A2.opts.fetchEndpoint = t;
    }
    static get fetchConnectionCache() {
      return true;
    }
    static set fetchConnectionCache(t) {
      console.warn("The `fetchConnectionCache` option is deprecated (now always `true`)");
    }
    static get fetchFunction() {
      return A2.opts.fetchFunction ?? A2.defaults.fetchFunction;
    }
    static set fetchFunction(t) {
      A2.opts.fetchFunction = t;
    }
    static get webSocketConstructor() {
      return A2.opts.webSocketConstructor ?? A2.defaults.webSocketConstructor;
    }
    static set webSocketConstructor(t) {
      A2.opts.webSocketConstructor = t;
    }
    get webSocketConstructor() {
      return this.opts.webSocketConstructor ?? A2.webSocketConstructor;
    }
    set webSocketConstructor(t) {
      this.opts.webSocketConstructor = t;
    }
    static get wsProxy() {
      return A2.opts.wsProxy ?? A2.defaults.wsProxy;
    }
    static set wsProxy(t) {
      A2.opts.wsProxy = t;
    }
    get wsProxy() {
      return this.opts.wsProxy ?? A2.wsProxy;
    }
    set wsProxy(t) {
      this.opts.wsProxy = t;
    }
    static get coalesceWrites() {
      return A2.opts.coalesceWrites ?? A2.defaults.coalesceWrites;
    }
    static set coalesceWrites(t) {
      A2.opts.coalesceWrites = t;
    }
    get coalesceWrites() {
      return this.opts.coalesceWrites ?? A2.coalesceWrites;
    }
    set coalesceWrites(t) {
      this.opts.coalesceWrites = t;
    }
    static get useSecureWebSocket() {
      return A2.opts.useSecureWebSocket ?? A2.defaults.useSecureWebSocket;
    }
    static set useSecureWebSocket(t) {
      A2.opts.useSecureWebSocket = t;
    }
    get useSecureWebSocket() {
      return this.opts.useSecureWebSocket ?? A2.useSecureWebSocket;
    }
    set useSecureWebSocket(t) {
      this.opts.useSecureWebSocket = t;
    }
    static get forceDisablePgSSL() {
      return A2.opts.forceDisablePgSSL ?? A2.defaults.forceDisablePgSSL;
    }
    static set forceDisablePgSSL(t) {
      A2.opts.forceDisablePgSSL = t;
    }
    get forceDisablePgSSL() {
      return this.opts.forceDisablePgSSL ?? A2.forceDisablePgSSL;
    }
    set forceDisablePgSSL(t) {
      this.opts.forceDisablePgSSL = t;
    }
    static get disableSNI() {
      return A2.opts.disableSNI ?? A2.defaults.disableSNI;
    }
    static set disableSNI(t) {
      A2.opts.disableSNI = t;
    }
    get disableSNI() {
      return this.opts.disableSNI ?? A2.disableSNI;
    }
    set disableSNI(t) {
      this.opts.disableSNI = t;
    }
    static get disableWarningInBrowsers() {
      return A2.opts.disableWarningInBrowsers ?? A2.defaults.disableWarningInBrowsers;
    }
    static set disableWarningInBrowsers(t) {
      A2.opts.disableWarningInBrowsers = t;
    }
    get disableWarningInBrowsers() {
      return this.opts.disableWarningInBrowsers ?? A2.disableWarningInBrowsers;
    }
    set disableWarningInBrowsers(t) {
      this.opts.disableWarningInBrowsers = t;
    }
    static get pipelineConnect() {
      return A2.opts.pipelineConnect ?? A2.defaults.pipelineConnect;
    }
    static set pipelineConnect(t) {
      A2.opts.pipelineConnect = t;
    }
    get pipelineConnect() {
      return this.opts.pipelineConnect ?? A2.pipelineConnect;
    }
    set pipelineConnect(t) {
      this.opts.pipelineConnect = t;
    }
    static get subtls() {
      return A2.opts.subtls ?? A2.defaults.subtls;
    }
    static set subtls(t) {
      A2.opts.subtls = t;
    }
    get subtls() {
      return this.opts.subtls ?? A2.subtls;
    }
    set subtls(t) {
      this.opts.subtls = t;
    }
    static get pipelineTLS() {
      return A2.opts.pipelineTLS ?? A2.defaults.pipelineTLS;
    }
    static set pipelineTLS(t) {
      A2.opts.pipelineTLS = t;
    }
    get pipelineTLS() {
      return this.opts.pipelineTLS ?? A2.pipelineTLS;
    }
    set pipelineTLS(t) {
      this.opts.pipelineTLS = t;
    }
    static get rootCerts() {
      return A2.opts.rootCerts ?? A2.defaults.rootCerts;
    }
    static set rootCerts(t) {
      A2.opts.rootCerts = t;
    }
    get rootCerts() {
      return this.opts.rootCerts ?? A2.rootCerts;
    }
    set rootCerts(t) {
      this.opts.rootCerts = t;
    }
    wsProxyAddrForHost(t, n) {
      let i = this.wsProxy;
      if (i === void 0) throw new Error("No WebSocket proxy is configured. Please see https://github.com/neondatabase/serverless/blob/main/CONFIG.md#wsproxy-string--host-string-port-number--string--string");
      return typeof i == "function" ? i(t, n) : `${i}?address=${t}:${n}`;
    }
    setNoDelay() {
      return this;
    }
    setKeepAlive() {
      return this;
    }
    ref() {
      return this;
    }
    unref() {
      return this;
    }
    connect(t, n, i) {
      this.connecting = true, i && this.once("connect", i);
      let s = a(() => {
        this.connecting = false, this.pending = false, this.emit("connect"), this.emit("ready");
      }, "handleWebSocketOpen"), o = a((c, l = false) => {
        c.binaryType = "arraybuffer", c.addEventListener("error", (f) => {
          this.emit("error", f), this.emit("close");
        }), c.addEventListener("message", (f) => {
          if (this.tlsState === 0) {
            let m = d.from(f.data);
            this.emit("data", m);
          }
        }), c.addEventListener("close", () => {
          this.destroyed = true, this.emit("close");
        }), l ? s() : c.addEventListener("open", s);
      }, "configureWebSocket"), u;
      try {
        u = this.wsProxyAddrForHost(n, typeof t == "string" ? parseInt(t, 10) : t);
      } catch (c) {
        this.emit("error", c), this.emit("close");
        return;
      }
      try {
        let l = (this.useSecureWebSocket ? "wss:" : "ws:") + "//" + u;
        if (this.webSocketConstructor !== void 0) this.ws = new this.webSocketConstructor(l), o(this.ws);
        else try {
          this.ws = new WebSocket(l), o(this.ws);
        } catch {
          this.ws = new __unstable_WebSocket(l), o(
            this.ws
          );
        }
      } catch (c) {
        let f = (this.useSecureWebSocket ? "https:" : "http:") + "//" + u;
        fetch(f, { headers: { Upgrade: "websocket" } }).then((m) => {
          if (this.ws = m.webSocket, this.ws == null) throw c;
          this.ws.accept(), o(this.ws, true);
        }).catch((m) => {
          this.emit("error", new Error(`All attempts to open a WebSocket to connect to the database failed. Please refer to https://github.com/neondatabase/serverless/blob/main/CONFIG.md#websocketconstructor-typeof-websocket--undefined. Details: ${m}`)), this.emit("close");
        });
      }
    }
    async startTls(t) {
      if (this.subtls === void 0) throw new Error("For Postgres SSL connections, you must set `neonConfig.subtls` to the subtls library. See https://github.com/neondatabase/serverless/blob/main/CONFIG.md for more information.");
      this.tlsState = 1;
      let n = await this.subtls.TrustedCert.databaseFromPEM(this.rootCerts), i = new this.subtls.WebSocketReadQueue(this.ws), s = i.read.bind(i), o = this.rawWrite.bind(this), { read: u, write: c } = await this.subtls.startTls(t, n, s, o, { useSNI: !this.disableSNI, expectPreData: this.pipelineTLS ? new Uint8Array([83]) : void 0 });
      this.tlsRead = u, this.tlsWrite = c, this.tlsState = 2, this.encrypted = true, this.authorized = true, this.emit(
        "secureConnection",
        this
      ), this.tlsReadLoop().catch((l) => {
        this.destroyed || (this.destroyed = true, this.emit("error", l), this.ws?.close());
      });
    }
    async tlsReadLoop() {
      for (; ; ) {
        let t = await this.tlsRead();
        if (t === void 0) break;
        {
          let n = d.from(t);
          this.emit("data", n);
        }
      }
    }
    rawWrite(t) {
      if (!this.coalesceWrites) {
        this.ws && this.ws.send(t);
        return;
      }
      if (this.writeBuffer === void 0) this.writeBuffer = t, setTimeout(() => {
        this.ws && this.ws.send(this.writeBuffer), this.writeBuffer = void 0;
      }, 0);
      else {
        let n = new Uint8Array(this.writeBuffer.length + t.length);
        n.set(this.writeBuffer), n.set(t, this.writeBuffer.length), this.writeBuffer = n;
      }
    }
    write(t, n = "utf8", i = (s) => {
    }) {
      return t.length === 0 ? (i(), true) : (typeof t == "string" && (t = d.from(t, n)), this.tlsState === 0 ? (this.rawWrite(t), i()) : this.tlsState === 1 ? this.once("secureConnection", () => {
        this.write(t, n, i);
      }) : (this.tlsWrite(t), i()), true);
    }
    end(t = d.alloc(0), n = "utf8", i = () => {
    }) {
      return this.write(t, n, () => {
        this.ws?.close(), i();
      }), this;
    }
    destroy() {
      return this.destroyed = true, this.end();
    }
  };
  a(A, "Socket"), E(A, "defaults", {
    poolQueryViaFetch: false,
    fetchEndpoint: a((t, n, i) => {
      let s;
      return i?.jwtAuth ? s = t.replace(Ci, "apiauth.") : s = t.replace(Ci, "api."), "https://" + s + "/sql";
    }, "fetchEndpoint"),
    fetchConnectionCache: true,
    fetchFunction: void 0,
    webSocketConstructor: void 0,
    wsProxy: a((t) => t + "/v2", "wsProxy"),
    useSecureWebSocket: true,
    forceDisablePgSSL: true,
    coalesceWrites: true,
    pipelineConnect: "password",
    subtls: void 0,
    rootCerts: "",
    pipelineTLS: false,
    disableSNI: false,
    disableWarningInBrowsers: false
  }), E(A, "opts", {});
  de = A;
});
var tr = T((Ii) => {
  "use strict";
  h();
  Ii.parse = function(r, e) {
    return new er(r, e).parse();
  };
  var St = class St2 {
    constructor(e, t) {
      this.source = e, this.transform = t || Oa, this.position = 0, this.entries = [], this.recorded = [], this.dimension = 0;
    }
    isEof() {
      return this.position >= this.source.length;
    }
    nextCharacter() {
      var e = this.source[this.position++];
      return e === "\\" ? { value: this.source[this.position++], escaped: true } : { value: e, escaped: false };
    }
    record(e) {
      this.recorded.push(
        e
      );
    }
    newEntry(e) {
      var t;
      (this.recorded.length > 0 || e) && (t = this.recorded.join(""), t === "NULL" && !e && (t = null), t !== null && (t = this.transform(t)), this.entries.push(t), this.recorded = []);
    }
    consumeDimensions() {
      if (this.source[0] === "[") for (; !this.isEof(); ) {
        var e = this.nextCharacter();
        if (e.value === "=") break;
      }
    }
    parse(e) {
      var t, n, i;
      for (this.consumeDimensions(); !this.isEof(); ) if (t = this.nextCharacter(), t.value === "{" && !i) this.dimension++, this.dimension > 1 && (n = new St2(this.source.substr(this.position - 1), this.transform), this.entries.push(n.parse(
        true
      )), this.position += n.position - 2);
      else if (t.value === "}" && !i) {
        if (this.dimension--, !this.dimension && (this.newEntry(), e)) return this.entries;
      } else t.value === '"' && !t.escaped ? (i && this.newEntry(true), i = !i) : t.value === "," && !i ? this.newEntry() : this.record(t.value);
      if (this.dimension !== 0) throw new Error("array dimension not balanced");
      return this.entries;
    }
  };
  a(St, "ArrayParser");
  var er = St;
  function Oa(r) {
    return r;
  }
  a(Oa, "identity");
});
var rr = T((Mf, Pi) => {
  h();
  var Ua = tr();
  Pi.exports = { create: a(function(r, e) {
    return { parse: a(function() {
      return Ua.parse(r, e);
    }, "parse") };
  }, "create") };
});
var Bi = T((Uf, Li) => {
  "use strict";
  h();
  var Da = /(\d{1,})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})(\.\d{1,})?.*?( BC)?$/, Qa = /^(\d{1,})-(\d{2})-(\d{2})( BC)?$/, qa = /([Z+-])(\d{2})?:?(\d{2})?:?(\d{2})?/, Na = /^-?infinity$/;
  Li.exports = a(function(e) {
    if (Na.test(e)) return Number(e.replace("i", "I"));
    var t = Da.exec(e);
    if (!t) return Wa(
      e
    ) || null;
    var n = !!t[8], i = parseInt(t[1], 10);
    n && (i = Ri(i));
    var s = parseInt(t[2], 10) - 1, o = t[3], u = parseInt(
      t[4],
      10
    ), c = parseInt(t[5], 10), l = parseInt(t[6], 10), f = t[7];
    f = f ? 1e3 * parseFloat(f) : 0;
    var m, g = Ha(e);
    return g != null ? (m = new Date(Date.UTC(i, s, o, u, c, l, f)), nr(i) && m.setUTCFullYear(i), g !== 0 && m.setTime(m.getTime() - g)) : (m = new Date(i, s, o, u, c, l, f), nr(i) && m.setFullYear(i)), m;
  }, "parseDate");
  function Wa(r) {
    var e = Qa.exec(r);
    if (e) {
      var t = parseInt(e[1], 10), n = !!e[4];
      n && (t = Ri(t));
      var i = parseInt(e[2], 10) - 1, s = e[3], o = new Date(t, i, s);
      return nr(
        t
      ) && o.setFullYear(t), o;
    }
  }
  a(Wa, "getDate");
  function Ha(r) {
    if (r.endsWith("+00")) return 0;
    var e = qa.exec(r.split(" ")[1]);
    if (e) {
      var t = e[1];
      if (t === "Z") return 0;
      var n = t === "-" ? -1 : 1, i = parseInt(e[2], 10) * 3600 + parseInt(
        e[3] || 0,
        10
      ) * 60 + parseInt(e[4] || 0, 10);
      return i * n * 1e3;
    }
  }
  a(Ha, "timeZoneOffset");
  function Ri(r) {
    return -(r - 1);
  }
  a(Ri, "bcYearToNegativeYear");
  function nr(r) {
    return r >= 0 && r < 100;
  }
  a(nr, "is0To99");
});
var Mi = T((qf, Fi) => {
  h();
  Fi.exports = $a;
  var ja = Object.prototype.hasOwnProperty;
  function $a(r) {
    for (var e = 1; e < arguments.length; e++) {
      var t = arguments[e];
      for (var n in t) ja.call(t, n) && (r[n] = t[n]);
    }
    return r;
  }
  a($a, "extend");
});
var Ui = T((Hf, Oi) => {
  "use strict";
  h();
  var Ga = Mi();
  Oi.exports = Me;
  function Me(r) {
    if (!(this instanceof Me))
      return new Me(r);
    Ga(this, iu(r));
  }
  a(Me, "PostgresInterval");
  var Ka = [
    "seconds",
    "minutes",
    "hours",
    "days",
    "months",
    "years"
  ];
  Me.prototype.toPostgres = function() {
    var r = Ka.filter(this.hasOwnProperty, this);
    return this.milliseconds && r.indexOf("seconds") < 0 && r.push("seconds"), r.length === 0 ? "0" : r.map(function(e) {
      var t = this[e] || 0;
      return e === "seconds" && this.milliseconds && (t = (t + this.milliseconds / 1e3).toFixed(6).replace(
        /\.?0+$/,
        ""
      )), t + " " + e;
    }, this).join(" ");
  };
  var Va = { years: "Y", months: "M", days: "D", hours: "H", minutes: "M", seconds: "S" }, za = ["years", "months", "days"], Ya = ["hours", "minutes", "seconds"];
  Me.prototype.toISOString = Me.prototype.toISO = function() {
    var r = za.map(t, this).join(""), e = Ya.map(t, this).join("");
    return "P" + r + "T" + e;
    function t(n) {
      var i = this[n] || 0;
      return n === "seconds" && this.milliseconds && (i = (i + this.milliseconds / 1e3).toFixed(6).replace(
        /0+$/,
        ""
      )), i + Va[n];
    }
  };
  var ir = "([+-]?\\d+)", Za = ir + "\\s+years?", Ja = ir + "\\s+mons?", Xa = ir + "\\s+days?", eu = "([+-])?([\\d]*):(\\d\\d):(\\d\\d)\\.?(\\d{1,6})?", tu = new RegExp([Za, Ja, Xa, eu].map(function(r) {
    return "(" + r + ")?";
  }).join("\\s*")), ki = { years: 2, months: 4, days: 6, hours: 9, minutes: 10, seconds: 11, milliseconds: 12 }, ru = ["hours", "minutes", "seconds", "milliseconds"];
  function nu(r) {
    var e = r + "000000".slice(r.length);
    return parseInt(
      e,
      10
    ) / 1e3;
  }
  a(nu, "parseMilliseconds");
  function iu(r) {
    if (!r) return {};
    var e = tu.exec(r), t = e[8] === "-";
    return Object.keys(ki).reduce(function(n, i) {
      var s = ki[i], o = e[s];
      return !o || (o = i === "milliseconds" ? nu(o) : parseInt(o, 10), !o) || (t && ~ru.indexOf(i) && (o *= -1), n[i] = o), n;
    }, {});
  }
  a(iu, "parse");
});
var qi = T((Gf, Qi) => {
  "use strict";
  h();
  var Di = d.from || d;
  Qi.exports = a(function(e) {
    if (/^\\x/.test(e)) return Di(
      e.substr(2),
      "hex"
    );
    for (var t = "", n = 0; n < e.length; ) if (e[n] !== "\\") t += e[n], ++n;
    else if (/[0-7]{3}/.test(e.substr(n + 1, 3))) t += String.fromCharCode(parseInt(e.substr(n + 1, 3), 8)), n += 4;
    else {
      for (var i = 1; n + i < e.length && e[n + i] === "\\"; ) i++;
      for (var s = 0; s < Math.floor(i / 2); ++s) t += "\\";
      n += Math.floor(i / 2) * 2;
    }
    return Di(t, "binary");
  }, "parseBytea");
});
var Ki = T((zf, Gi) => {
  h();
  var Ke = tr(), Ve = rr(), Et = Bi(), Wi = Ui(), Hi = qi();
  function At(r) {
    return a(function(t) {
      return t === null ? t : r(t);
    }, "nullAllowed");
  }
  a(At, "allowNull");
  function ji(r) {
    return r === null ? r : r === "TRUE" || r === "t" || r === "true" || r === "y" || r === "yes" || r === "on" || r === "1";
  }
  a(ji, "parseBool");
  function su(r) {
    return r ? Ke.parse(r, ji) : null;
  }
  a(su, "parseBoolArray");
  function ou(r) {
    return parseInt(r, 10);
  }
  a(ou, "parseBaseTenInt");
  function sr(r) {
    return r ? Ke.parse(r, At(ou)) : null;
  }
  a(sr, "parseIntegerArray");
  function au(r) {
    return r ? Ke.parse(r, At(function(e) {
      return $i(e).trim();
    })) : null;
  }
  a(au, "parseBigIntegerArray");
  var uu = a(function(r) {
    if (!r) return null;
    var e = Ve.create(r, function(t) {
      return t !== null && (t = cr(t)), t;
    });
    return e.parse();
  }, "parsePointArray"), or = a(function(r) {
    if (!r) return null;
    var e = Ve.create(r, function(t) {
      return t !== null && (t = parseFloat(t)), t;
    });
    return e.parse();
  }, "parseFloatArray"), ee = a(function(r) {
    if (!r) return null;
    var e = Ve.create(r);
    return e.parse();
  }, "parseStringArray"), ar = a(function(r) {
    if (!r) return null;
    var e = Ve.create(
      r,
      function(t) {
        return t !== null && (t = Et(t)), t;
      }
    );
    return e.parse();
  }, "parseDateArray"), cu = a(function(r) {
    if (!r)
      return null;
    var e = Ve.create(r, function(t) {
      return t !== null && (t = Wi(t)), t;
    });
    return e.parse();
  }, "parseIntervalArray"), lu = a(function(r) {
    return r ? Ke.parse(r, At(Hi)) : null;
  }, "parseByteAArray"), ur = a(function(r) {
    return parseInt(r, 10);
  }, "parseInteger"), $i = a(function(r) {
    var e = String(r);
    return /^\d+$/.test(e) ? e : r;
  }, "parseBigInteger"), Ni = a(function(r) {
    return r ? Ke.parse(r, At(JSON.parse)) : null;
  }, "parseJsonArray"), cr = a(
    function(r) {
      return r[0] !== "(" ? null : (r = r.substring(1, r.length - 1).split(","), { x: parseFloat(r[0]), y: parseFloat(
        r[1]
      ) });
    },
    "parsePoint"
  ), fu = a(function(r) {
    if (r[0] !== "<" && r[1] !== "(") return null;
    for (var e = "(", t = "", n = false, i = 2; i < r.length - 1; i++) {
      if (n || (e += r[i]), r[i] === ")") {
        n = true;
        continue;
      } else if (!n) continue;
      r[i] !== "," && (t += r[i]);
    }
    var s = cr(e);
    return s.radius = parseFloat(t), s;
  }, "parseCircle"), hu = a(function(r) {
    r(20, $i), r(21, ur), r(23, ur), r(26, ur), r(700, parseFloat), r(701, parseFloat), r(16, ji), r(1082, Et), r(1114, Et), r(1184, Et), r(
      600,
      cr
    ), r(651, ee), r(718, fu), r(1e3, su), r(1001, lu), r(1005, sr), r(1007, sr), r(1028, sr), r(1016, au), r(1017, uu), r(1021, or), r(1022, or), r(1231, or), r(1014, ee), r(1015, ee), r(1008, ee), r(1009, ee), r(1040, ee), r(1041, ee), r(
      1115,
      ar
    ), r(1182, ar), r(1185, ar), r(1186, Wi), r(1187, cu), r(17, Hi), r(114, JSON.parse.bind(JSON)), r(3802, JSON.parse.bind(JSON)), r(199, Ni), r(3807, Ni), r(3907, ee), r(2951, ee), r(791, ee), r(1183, ee), r(1270, ee);
  }, "init");
  Gi.exports = { init: hu };
});
var zi = T((Jf, Vi) => {
  "use strict";
  h();
  var z = 1e6;
  function pu(r) {
    var e = r.readInt32BE(0), t = r.readUInt32BE(
      4
    ), n = "";
    e < 0 && (e = ~e + (t === 0), t = ~t + 1 >>> 0, n = "-");
    var i = "", s, o, u, c, l, f;
    {
      if (s = e % z, e = e / z >>> 0, o = 4294967296 * s + t, t = o / z >>> 0, u = "" + (o - z * t), t === 0 && e === 0) return n + u + i;
      for (c = "", l = 6 - u.length, f = 0; f < l; f++) c += "0";
      i = c + u + i;
    }
    {
      if (s = e % z, e = e / z >>> 0, o = 4294967296 * s + t, t = o / z >>> 0, u = "" + (o - z * t), t === 0 && e === 0) return n + u + i;
      for (c = "", l = 6 - u.length, f = 0; f < l; f++) c += "0";
      i = c + u + i;
    }
    {
      if (s = e % z, e = e / z >>> 0, o = 4294967296 * s + t, t = o / z >>> 0, u = "" + (o - z * t), t === 0 && e === 0) return n + u + i;
      for (c = "", l = 6 - u.length, f = 0; f < l; f++) c += "0";
      i = c + u + i;
    }
    return s = e % z, o = 4294967296 * s + t, u = "" + o % z, n + u + i;
  }
  a(pu, "readInt8");
  Vi.exports = pu;
});
var es = T((th, Xi) => {
  h();
  var du = zi(), B = a(function(r, e, t, n, i) {
    t = t || 0, n = n || false, i = i || function(w, S, k) {
      return w * Math.pow(2, k) + S;
    };
    var s = t >> 3, o = a(function(w) {
      return n ? ~w & 255 : w;
    }, "inv"), u = 255, c = 8 - t % 8;
    e < c && (u = 255 << 8 - e & 255, c = e), t && (u = u >> t % 8);
    var l = 0;
    t % 8 + e >= 8 && (l = i(0, o(r[s]) & u, c));
    for (var f = e + t >> 3, m = s + 1; m < f; m++) l = i(l, o(
      r[m]
    ), 8);
    var g = (e + t) % 8;
    return g > 0 && (l = i(l, o(r[f]) >> 8 - g, g)), l;
  }, "parseBits"), Ji = a(function(r, e, t) {
    var n = Math.pow(2, t - 1) - 1, i = B(r, 1), s = B(r, t, 1);
    if (s === 0) return 0;
    var o = 1, u = a(function(l, f, m) {
      l === 0 && (l = 1);
      for (var g = 1; g <= m; g++) o /= 2, (f & 1 << m - g) > 0 && (l += o);
      return l;
    }, "parsePrecisionBits"), c = B(r, e, t + 1, false, u);
    return s == Math.pow(
      2,
      t + 1
    ) - 1 ? c === 0 ? i === 0 ? 1 / 0 : -1 / 0 : NaN : (i === 0 ? 1 : -1) * Math.pow(2, s - n) * c;
  }, "parseFloatFromBits"), yu = a(function(r) {
    return B(r, 1) == 1 ? -1 * (B(r, 15, 1, true) + 1) : B(r, 15, 1);
  }, "parseInt16"), Yi = a(function(r) {
    return B(r, 1) == 1 ? -1 * (B(
      r,
      31,
      1,
      true
    ) + 1) : B(r, 31, 1);
  }, "parseInt32"), mu = a(function(r) {
    return Ji(r, 23, 8);
  }, "parseFloat32"), gu = a(function(r) {
    return Ji(r, 52, 11);
  }, "parseFloat64"), wu = a(function(r) {
    var e = B(r, 16, 32);
    if (e == 49152) return NaN;
    for (var t = Math.pow(1e4, B(r, 16, 16)), n = 0, i = [], s = B(r, 16), o = 0; o < s; o++) n += B(r, 16, 64 + 16 * o) * t, t /= 1e4;
    var u = Math.pow(10, B(
      r,
      16,
      48
    ));
    return (e === 0 ? 1 : -1) * Math.round(n * u) / u;
  }, "parseNumeric"), Zi = a(function(r, e) {
    var t = B(e, 1), n = B(
      e,
      63,
      1
    ), i = new Date((t === 0 ? 1 : -1) * n / 1e3 + 9466848e5);
    return r || i.setTime(i.getTime() + i.getTimezoneOffset() * 6e4), i.usec = n % 1e3, i.getMicroSeconds = function() {
      return this.usec;
    }, i.setMicroSeconds = function(s) {
      this.usec = s;
    }, i.getUTCMicroSeconds = function() {
      return this.usec;
    }, i;
  }, "parseDate"), ze = a(
    function(r) {
      for (var e = B(
        r,
        32
      ), t = B(r, 32, 32), n = B(r, 32, 64), i = 96, s = [], o = 0; o < e; o++) s[o] = B(r, 32, i), i += 32, i += 32;
      var u = a(function(l) {
        var f = B(r, 32, i);
        if (i += 32, f == 4294967295) return null;
        var m;
        if (l == 23 || l == 20) return m = B(r, f * 8, i), i += f * 8, m;
        if (l == 25) return m = r.toString(this.encoding, i >> 3, (i += f << 3) >> 3), m;
        console.log("ERROR: ElementType not implemented: " + l);
      }, "parseElement"), c = a(function(l, f) {
        var m = [], g;
        if (l.length > 1) {
          var w = l.shift();
          for (g = 0; g < w; g++) m[g] = c(l, f);
          l.unshift(w);
        } else for (g = 0; g < l[0]; g++) m[g] = u(f);
        return m;
      }, "parse");
      return c(s, n);
    },
    "parseArray"
  ), bu = a(function(r) {
    return r.toString("utf8");
  }, "parseText"), xu = a(function(r) {
    return r === null ? null : B(r, 8) > 0;
  }, "parseBool"), vu = a(function(r) {
    r(20, du), r(21, yu), r(23, Yi), r(26, Yi), r(1700, wu), r(700, mu), r(701, gu), r(16, xu), r(1114, Zi.bind(null, false)), r(1184, Zi.bind(null, true)), r(1e3, ze), r(1007, ze), r(1016, ze), r(1008, ze), r(1009, ze), r(25, bu);
  }, "init");
  Xi.exports = { init: vu };
});
var rs = T((ih, ts) => {
  h();
  ts.exports = {
    BOOL: 16,
    BYTEA: 17,
    CHAR: 18,
    INT8: 20,
    INT2: 21,
    INT4: 23,
    REGPROC: 24,
    TEXT: 25,
    OID: 26,
    TID: 27,
    XID: 28,
    CID: 29,
    JSON: 114,
    XML: 142,
    PG_NODE_TREE: 194,
    SMGR: 210,
    PATH: 602,
    POLYGON: 604,
    CIDR: 650,
    FLOAT4: 700,
    FLOAT8: 701,
    ABSTIME: 702,
    RELTIME: 703,
    TINTERVAL: 704,
    CIRCLE: 718,
    MACADDR8: 774,
    MONEY: 790,
    MACADDR: 829,
    INET: 869,
    ACLITEM: 1033,
    BPCHAR: 1042,
    VARCHAR: 1043,
    DATE: 1082,
    TIME: 1083,
    TIMESTAMP: 1114,
    TIMESTAMPTZ: 1184,
    INTERVAL: 1186,
    TIMETZ: 1266,
    BIT: 1560,
    VARBIT: 1562,
    NUMERIC: 1700,
    REFCURSOR: 1790,
    REGPROCEDURE: 2202,
    REGOPER: 2203,
    REGOPERATOR: 2204,
    REGCLASS: 2205,
    REGTYPE: 2206,
    UUID: 2950,
    TXID_SNAPSHOT: 2970,
    PG_LSN: 3220,
    PG_NDISTINCT: 3361,
    PG_DEPENDENCIES: 3402,
    TSVECTOR: 3614,
    TSQUERY: 3615,
    GTSVECTOR: 3642,
    REGCONFIG: 3734,
    REGDICTIONARY: 3769,
    JSONB: 3802,
    REGNAMESPACE: 4089,
    REGROLE: 4096
  };
});
var Je = T((Ze) => {
  h();
  var Su = Ki(), Eu = es(), Au = rr(), Cu = rs();
  Ze.getTypeParser = _u;
  Ze.setTypeParser = Tu;
  Ze.arrayParser = Au;
  Ze.builtins = Cu;
  var Ye = { text: {}, binary: {} };
  function ns(r) {
    return String(r);
  }
  a(ns, "noParse");
  function _u(r, e) {
    return e = e || "text", Ye[e] && Ye[e][r] || ns;
  }
  a(_u, "getTypeParser");
  function Tu(r, e, t) {
    typeof e == "function" && (t = e, e = "text"), Ye[e][r] = t;
  }
  a(Tu, "setTypeParser");
  Su.init(function(r, e) {
    Ye.text[r] = e;
  });
  Eu.init(function(r, e) {
    Ye.binary[r] = e;
  });
});
var _t = T((ch, is) => {
  "use strict";
  h();
  var Iu = Je();
  function Ct(r) {
    this._types = r || Iu, this.text = {}, this.binary = {};
  }
  a(Ct, "TypeOverrides");
  Ct.prototype.getOverrides = function(r) {
    switch (r) {
      case "text":
        return this.text;
      case "binary":
        return this.binary;
      default:
        return {};
    }
  };
  Ct.prototype.setTypeParser = function(r, e, t) {
    typeof e == "function" && (t = e, e = "text"), this.getOverrides(e)[r] = t;
  };
  Ct.prototype.getTypeParser = function(r, e) {
    return e = e || "text", this.getOverrides(e)[r] || this._types.getTypeParser(r, e);
  };
  is.exports = Ct;
});
function Xe(r) {
  let e = 1779033703, t = 3144134277, n = 1013904242, i = 2773480762, s = 1359893119, o = 2600822924, u = 528734635, c = 1541459225, l = 0, f = 0, m = [
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ], g = a((I, C) => I >>> C | I << 32 - C, "rrot"), w = new Uint32Array(64), S = new Uint8Array(64), k = a(() => {
    for (let R = 0, $ = 0; R < 16; R++, $ += 4) w[R] = S[$] << 24 | S[$ + 1] << 16 | S[$ + 2] << 8 | S[$ + 3];
    for (let R = 16; R < 64; R++) {
      let $ = g(w[R - 15], 7) ^ g(w[R - 15], 18) ^ w[R - 15] >>> 3, Ee = g(
        w[R - 2],
        17
      ) ^ g(w[R - 2], 19) ^ w[R - 2] >>> 10;
      w[R] = w[R - 16] + $ + w[R - 7] + Ee | 0;
    }
    let I = e, C = t, re = n, ne = i, j = s, oe = o, ae = u, me2 = c;
    for (let R = 0; R < 64; R++) {
      let $ = g(j, 6) ^ g(j, 11) ^ g(j, 25), Ee = j & oe ^ ~j & ae, ue = me2 + $ + Ee + m[R] + w[R] | 0, Te = g(I, 2) ^ g(
        I,
        13
      ) ^ g(I, 22), ce = I & C ^ I & re ^ C & re, G = Te + ce | 0;
      me2 = ae, ae = oe, oe = j, j = ne + ue | 0, ne = re, re = C, C = I, I = ue + G | 0;
    }
    e = e + I | 0, t = t + C | 0, n = n + re | 0, i = i + ne | 0, s = s + j | 0, o = o + oe | 0, u = u + ae | 0, c = c + me2 | 0, f = 0;
  }, "process"), Q = a(
    (I) => {
      typeof I == "string" && (I = new TextEncoder().encode(I));
      for (let C = 0; C < I.length; C++) S[f++] = I[C], f === 64 && k();
      l += I.length;
    },
    "add"
  ), he = a(() => {
    if (S[f++] = 128, f == 64 && k(), f + 8 > 64) {
      for (; f < 64; ) S[f++] = 0;
      k();
    }
    for (; f < 58; ) S[f++] = 0;
    let I = l * 8;
    S[f++] = I / 1099511627776 & 255, S[f++] = I / 4294967296 & 255, S[f++] = I >>> 24, S[f++] = I >>> 16 & 255, S[f++] = I >>> 8 & 255, S[f++] = I & 255, k();
    let C = new Uint8Array(32);
    return C[0] = e >>> 24, C[1] = e >>> 16 & 255, C[2] = e >>> 8 & 255, C[3] = e & 255, C[4] = t >>> 24, C[5] = t >>> 16 & 255, C[6] = t >>> 8 & 255, C[7] = t & 255, C[8] = n >>> 24, C[9] = n >>> 16 & 255, C[10] = n >>> 8 & 255, C[11] = n & 255, C[12] = i >>> 24, C[13] = i >>> 16 & 255, C[14] = i >>> 8 & 255, C[15] = i & 255, C[16] = s >>> 24, C[17] = s >>> 16 & 255, C[18] = s >>> 8 & 255, C[19] = s & 255, C[20] = o >>> 24, C[21] = o >>> 16 & 255, C[22] = o >>> 8 & 255, C[23] = o & 255, C[24] = u >>> 24, C[25] = u >>> 16 & 255, C[26] = u >>> 8 & 255, C[27] = u & 255, C[28] = c >>> 24, C[29] = c >>> 16 & 255, C[30] = c >>> 8 & 255, C[31] = c & 255, C;
  }, "digest");
  return r === void 0 ? { add: Q, digest: he } : (Q(r), he());
}
var ss = K(() => {
  "use strict";
  h();
  a(Xe, "sha256");
});
var M;
var et;
var os = K(() => {
  "use strict";
  h();
  M = class M2 {
    constructor() {
      E(this, "_dataLength", 0);
      E(this, "_bufferLength", 0);
      E(this, "_state", new Int32Array(4));
      E(this, "_buffer", new ArrayBuffer(68));
      E(this, "_buffer8");
      E(this, "_buffer32");
      this._buffer8 = new Uint8Array(this._buffer, 0, 68), this._buffer32 = new Uint32Array(this._buffer, 0, 17), this.start();
    }
    static hashByteArray(e, t = false) {
      return this.onePassHasher.start().appendByteArray(
        e
      ).end(t);
    }
    static hashStr(e, t = false) {
      return this.onePassHasher.start().appendStr(e).end(t);
    }
    static hashAsciiStr(e, t = false) {
      return this.onePassHasher.start().appendAsciiStr(e).end(t);
    }
    static _hex(e) {
      let t = M2.hexChars, n = M2.hexOut, i, s, o, u;
      for (u = 0; u < 4; u += 1) for (s = u * 8, i = e[u], o = 0; o < 8; o += 2) n[s + 1 + o] = t.charAt(i & 15), i >>>= 4, n[s + 0 + o] = t.charAt(
        i & 15
      ), i >>>= 4;
      return n.join("");
    }
    static _md5cycle(e, t) {
      let n = e[0], i = e[1], s = e[2], o = e[3];
      n += (i & s | ~i & o) + t[0] - 680876936 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[1] - 389564586 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[2] + 606105819 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[3] - 1044525330 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[4] - 176418897 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[5] + 1200080426 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[6] - 1473231341 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[7] - 45705983 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[8] + 1770035416 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[9] - 1958414417 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[10] - 42063 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[11] - 1990404162 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[12] + 1804603682 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[13] - 40341101 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[14] - 1502002290 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[15] + 1236535329 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & o | s & ~o) + t[1] - 165796510 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[6] - 1069501632 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[11] + 643717713 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[0] - 373897302 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[5] - 701558691 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[10] + 38016083 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[15] - 660478335 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[4] - 405537848 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[9] + 568446438 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[14] - 1019803690 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[3] - 187363961 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[8] + 1163531501 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[13] - 1444681467 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[2] - 51403784 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[7] + 1735328473 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[12] - 1926607734 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i ^ s ^ o) + t[5] - 378558 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[8] - 2022574463 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[11] + 1839030562 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[14] - 35309556 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[1] - 1530992060 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[4] + 1272893353 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[7] - 155497632 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[10] - 1094730640 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[13] + 681279174 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[0] - 358537222 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[3] - 722521979 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[6] + 76029189 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[9] - 640364487 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[12] - 421815835 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[15] + 530742520 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[2] - 995338651 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (s ^ (i | ~o)) + t[0] - 198630844 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[7] + 1126891415 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[14] - 1416354905 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[5] - 57434055 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[12] + 1700485571 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[3] - 1894986606 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[10] - 1051523 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[1] - 2054922799 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[8] + 1873313359 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[15] - 30611744 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[6] - 1560198380 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[13] + 1309151649 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[4] - 145523070 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[11] - 1120210379 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[2] + 718787259 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[9] - 343485551 | 0, i = (i << 21 | i >>> 11) + s | 0, e[0] = n + e[0] | 0, e[1] = i + e[1] | 0, e[2] = s + e[2] | 0, e[3] = o + e[3] | 0;
    }
    start() {
      return this._dataLength = 0, this._bufferLength = 0, this._state.set(M2.stateIdentity), this;
    }
    appendStr(e) {
      let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o;
      for (o = 0; o < e.length; o += 1) {
        if (s = e.charCodeAt(o), s < 128) t[i++] = s;
        else if (s < 2048) t[i++] = (s >>> 6) + 192, t[i++] = s & 63 | 128;
        else if (s < 55296 || s > 56319) t[i++] = (s >>> 12) + 224, t[i++] = s >>> 6 & 63 | 128, t[i++] = s & 63 | 128;
        else {
          if (s = (s - 55296) * 1024 + (e.charCodeAt(++o) - 56320) + 65536, s > 1114111) throw new Error(
            "Unicode standard supports code points up to U+10FFFF"
          );
          t[i++] = (s >>> 18) + 240, t[i++] = s >>> 12 & 63 | 128, t[i++] = s >>> 6 & 63 | 128, t[i++] = s & 63 | 128;
        }
        i >= 64 && (this._dataLength += 64, M2._md5cycle(this._state, n), i -= 64, n[0] = n[16]);
      }
      return this._bufferLength = i, this;
    }
    appendAsciiStr(e) {
      let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o = 0;
      for (; ; ) {
        for (s = Math.min(e.length - o, 64 - i); s--; ) t[i++] = e.charCodeAt(o++);
        if (i < 64) break;
        this._dataLength += 64, M2._md5cycle(this._state, n), i = 0;
      }
      return this._bufferLength = i, this;
    }
    appendByteArray(e) {
      let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o = 0;
      for (; ; ) {
        for (s = Math.min(e.length - o, 64 - i); s--; ) t[i++] = e[o++];
        if (i < 64) break;
        this._dataLength += 64, M2._md5cycle(this._state, n), i = 0;
      }
      return this._bufferLength = i, this;
    }
    getState() {
      let e = this._state;
      return { buffer: String.fromCharCode.apply(null, Array.from(this._buffer8)), buflen: this._bufferLength, length: this._dataLength, state: [e[0], e[1], e[2], e[3]] };
    }
    setState(e) {
      let t = e.buffer, n = e.state, i = this._state, s;
      for (this._dataLength = e.length, this._bufferLength = e.buflen, i[0] = n[0], i[1] = n[1], i[2] = n[2], i[3] = n[3], s = 0; s < t.length; s += 1) this._buffer8[s] = t.charCodeAt(s);
    }
    end(e = false) {
      let t = this._bufferLength, n = this._buffer8, i = this._buffer32, s = (t >> 2) + 1;
      this._dataLength += t;
      let o = this._dataLength * 8;
      if (n[t] = 128, n[t + 1] = n[t + 2] = n[t + 3] = 0, i.set(M2.buffer32Identity.subarray(s), s), t > 55 && (M2._md5cycle(this._state, i), i.set(M2.buffer32Identity)), o <= 4294967295) i[14] = o;
      else {
        let u = o.toString(16).match(/(.*?)(.{0,8})$/);
        if (u === null) return;
        let c = parseInt(
          u[2],
          16
        ), l = parseInt(u[1], 16) || 0;
        i[14] = c, i[15] = l;
      }
      return M2._md5cycle(this._state, i), e ? this._state : M2._hex(
        this._state
      );
    }
  };
  a(M, "Md5"), E(M, "stateIdentity", new Int32Array([1732584193, -271733879, -1732584194, 271733878])), E(M, "buffer32Identity", new Int32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), E(M, "hexChars", "0123456789abcdef"), E(M, "hexOut", []), E(M, "onePassHasher", new M());
  et = M;
});
var lr = {};
se(lr, { createHash: () => Ru, createHmac: () => Lu, randomBytes: () => Pu });
function Pu(r) {
  return crypto.getRandomValues(d.alloc(r));
}
function Ru(r) {
  if (r === "sha256") return { update: a(function(e) {
    return { digest: a(
      function() {
        return d.from(Xe(e));
      },
      "digest"
    ) };
  }, "update") };
  if (r === "md5") return { update: a(function(e) {
    return {
      digest: a(function() {
        return typeof e == "string" ? et.hashStr(e) : et.hashByteArray(e);
      }, "digest")
    };
  }, "update") };
  throw new Error(`Hash type '${r}' not supported`);
}
function Lu(r, e) {
  if (r !== "sha256") throw new Error(`Only sha256 is supported (requested: '${r}')`);
  return { update: a(function(t) {
    return { digest: a(
      function() {
        typeof e == "string" && (e = new TextEncoder().encode(e)), typeof t == "string" && (t = new TextEncoder().encode(
          t
        ));
        let n = e.length;
        if (n > 64) e = Xe(e);
        else if (n < 64) {
          let c = new Uint8Array(64);
          c.set(e), e = c;
        }
        let i = new Uint8Array(
          64
        ), s = new Uint8Array(64);
        for (let c = 0; c < 64; c++) i[c] = 54 ^ e[c], s[c] = 92 ^ e[c];
        let o = new Uint8Array(t.length + 64);
        o.set(i, 0), o.set(t, 64);
        let u = new Uint8Array(96);
        return u.set(s, 0), u.set(Xe(o), 64), d.from(Xe(u));
      },
      "digest"
    ) };
  }, "update") };
}
var fr = K(() => {
  "use strict";
  h();
  ss();
  os();
  a(Pu, "randomBytes");
  a(Ru, "createHash");
  a(Lu, "createHmac");
});
var tt = T((Sh, hr) => {
  "use strict";
  h();
  hr.exports = {
    host: "localhost",
    user: y.platform === "win32" ? y.env.USERNAME : y.env.USER,
    database: void 0,
    password: null,
    connectionString: void 0,
    port: 5432,
    rows: 0,
    binary: false,
    max: 10,
    idleTimeoutMillis: 3e4,
    client_encoding: "",
    ssl: false,
    application_name: void 0,
    fallback_application_name: void 0,
    options: void 0,
    parseInputDatesAsUTC: false,
    statement_timeout: false,
    lock_timeout: false,
    idle_in_transaction_session_timeout: false,
    query_timeout: false,
    connect_timeout: 0,
    keepalives: 1,
    keepalives_idle: 0
  };
  var ke = Je(), Bu = ke.getTypeParser(20, "text"), Fu = ke.getTypeParser(
    1016,
    "text"
  );
  hr.exports.__defineSetter__("parseInt8", function(r) {
    ke.setTypeParser(20, "text", r ? ke.getTypeParser(
      23,
      "text"
    ) : Bu), ke.setTypeParser(1016, "text", r ? ke.getTypeParser(1007, "text") : Fu);
  });
});
var rt = T((Ah, us) => {
  "use strict";
  h();
  var Mu = (fr(), O(lr)), ku = tt();
  function Ou(r) {
    var e = r.replace(
      /\\/g,
      "\\\\"
    ).replace(/"/g, '\\"');
    return '"' + e + '"';
  }
  a(Ou, "escapeElement");
  function as(r) {
    for (var e = "{", t = 0; t < r.length; t++) t > 0 && (e = e + ","), r[t] === null || typeof r[t] > "u" ? e = e + "NULL" : Array.isArray(r[t]) ? e = e + as(r[t]) : r[t] instanceof d ? e += "\\\\x" + r[t].toString("hex") : e += Ou(Tt(r[t]));
    return e = e + "}", e;
  }
  a(as, "arrayString");
  var Tt = a(function(r, e) {
    if (r == null) return null;
    if (r instanceof d) return r;
    if (ArrayBuffer.isView(r)) {
      var t = d.from(r.buffer, r.byteOffset, r.byteLength);
      return t.length === r.byteLength ? t : t.slice(r.byteOffset, r.byteOffset + r.byteLength);
    }
    return r instanceof Date ? ku.parseInputDatesAsUTC ? Qu(r) : Du(r) : Array.isArray(r) ? as(r) : typeof r == "object" ? Uu(r, e) : r.toString();
  }, "prepareValue");
  function Uu(r, e) {
    if (r && typeof r.toPostgres == "function") {
      if (e = e || [], e.indexOf(r) !== -1) throw new Error('circular reference detected while preparing "' + r + '" for query');
      return e.push(r), Tt(r.toPostgres(Tt), e);
    }
    return JSON.stringify(r);
  }
  a(Uu, "prepareObject");
  function W(r, e) {
    for (r = "" + r; r.length < e; ) r = "0" + r;
    return r;
  }
  a(W, "pad");
  function Du(r) {
    var e = -r.getTimezoneOffset(), t = r.getFullYear(), n = t < 1;
    n && (t = Math.abs(t) + 1);
    var i = W(t, 4) + "-" + W(r.getMonth() + 1, 2) + "-" + W(r.getDate(), 2) + "T" + W(
      r.getHours(),
      2
    ) + ":" + W(r.getMinutes(), 2) + ":" + W(r.getSeconds(), 2) + "." + W(r.getMilliseconds(), 3);
    return e < 0 ? (i += "-", e *= -1) : i += "+", i += W(Math.floor(e / 60), 2) + ":" + W(e % 60, 2), n && (i += " BC"), i;
  }
  a(Du, "dateToString");
  function Qu(r) {
    var e = r.getUTCFullYear(), t = e < 1;
    t && (e = Math.abs(e) + 1);
    var n = W(e, 4) + "-" + W(r.getUTCMonth() + 1, 2) + "-" + W(r.getUTCDate(), 2) + "T" + W(r.getUTCHours(), 2) + ":" + W(r.getUTCMinutes(), 2) + ":" + W(r.getUTCSeconds(), 2) + "." + W(
      r.getUTCMilliseconds(),
      3
    );
    return n += "+00:00", t && (n += " BC"), n;
  }
  a(Qu, "dateToStringUTC");
  function qu(r, e, t) {
    return r = typeof r == "string" ? { text: r } : r, e && (typeof e == "function" ? r.callback = e : r.values = e), t && (r.callback = t), r;
  }
  a(qu, "normalizeQueryConfig");
  var pr = a(function(r) {
    return Mu.createHash("md5").update(r, "utf-8").digest("hex");
  }, "md5"), Nu = a(
    function(r, e, t) {
      var n = pr(e + r), i = pr(d.concat([d.from(n), t]));
      return "md5" + i;
    },
    "postgresMd5PasswordHash"
  );
  us.exports = {
    prepareValue: a(function(e) {
      return Tt(e);
    }, "prepareValueWrapper"),
    normalizeQueryConfig: qu,
    postgresMd5PasswordHash: Nu,
    md5: pr
  };
});
var nt = {};
se(nt, { default: () => ju });
var ju;
var it = K(() => {
  "use strict";
  h();
  ju = {};
});
var xs = T((qh, bs) => {
  "use strict";
  h();
  var dr = (fr(), O(lr));
  function $u(r) {
    if (r.indexOf("SCRAM-SHA-256") === -1) throw new Error("SASL: Only mechanism SCRAM-SHA-256 is currently supported");
    let e = dr.randomBytes(
      18
    ).toString("base64");
    return { mechanism: "SCRAM-SHA-256", clientNonce: e, response: "n,,n=*,r=" + e, message: "SASLInitialResponse" };
  }
  a($u, "startSession");
  function Gu(r, e, t) {
    if (r.message !== "SASLInitialResponse") throw new Error(
      "SASL: Last message was not SASLInitialResponse"
    );
    if (typeof e != "string") throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string");
    if (typeof t != "string") throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: serverData must be a string");
    let n = zu(t);
    if (n.nonce.startsWith(r.clientNonce)) {
      if (n.nonce.length === r.clientNonce.length) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce is too short");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce does not start with client nonce");
    var i = d.from(n.salt, "base64"), s = Ju(e, i, n.iteration), o = Oe(s, "Client Key"), u = Zu(
      o
    ), c = "n=*,r=" + r.clientNonce, l = "r=" + n.nonce + ",s=" + n.salt + ",i=" + n.iteration, f = "c=biws,r=" + n.nonce, m = c + "," + l + "," + f, g = Oe(u, m), w = ws(o, g), S = w.toString("base64"), k = Oe(s, "Server Key"), Q = Oe(k, m);
    r.message = "SASLResponse", r.serverSignature = Q.toString("base64"), r.response = f + ",p=" + S;
  }
  a(Gu, "continueSession");
  function Ku(r, e) {
    if (r.message !== "SASLResponse") throw new Error("SASL: Last message was not SASLResponse");
    if (typeof e != "string") throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: serverData must be a string");
    let { serverSignature: t } = Yu(
      e
    );
    if (t !== r.serverSignature) throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature does not match");
  }
  a(Ku, "finalizeSession");
  function Vu(r) {
    if (typeof r != "string") throw new TypeError("SASL: text must be a string");
    return r.split("").map((e, t) => r.charCodeAt(t)).every((e) => e >= 33 && e <= 43 || e >= 45 && e <= 126);
  }
  a(Vu, "isPrintableChars");
  function ms(r) {
    return /^(?:[a-zA-Z0-9+/]{4})*(?:[a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(r);
  }
  a(ms, "isBase64");
  function gs(r) {
    if (typeof r != "string") throw new TypeError("SASL: attribute pairs text must be a string");
    return new Map(r.split(",").map((e) => {
      if (!/^.=/.test(e)) throw new Error("SASL: Invalid attribute pair entry");
      let t = e[0], n = e.substring(2);
      return [t, n];
    }));
  }
  a(gs, "parseAttributePairs");
  function zu(r) {
    let e = gs(r), t = e.get("r");
    if (t) {
      if (!Vu(t)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce must only contain printable characters");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce missing");
    let n = e.get("s");
    if (n) {
      if (!ms(n)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt must be base64");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt missing");
    let i = e.get("i");
    if (i) {
      if (!/^[1-9][0-9]*$/.test(i)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: invalid iteration count");
    } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: iteration missing");
    let s = parseInt(i, 10);
    return { nonce: t, salt: n, iteration: s };
  }
  a(zu, "parseServerFirstMessage");
  function Yu(r) {
    let t = gs(r).get("v");
    if (t) {
      if (!ms(t)) throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature must be base64");
    } else throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature is missing");
    return { serverSignature: t };
  }
  a(Yu, "parseServerFinalMessage");
  function ws(r, e) {
    if (!d.isBuffer(r)) throw new TypeError("first argument must be a Buffer");
    if (!d.isBuffer(e)) throw new TypeError(
      "second argument must be a Buffer"
    );
    if (r.length !== e.length) throw new Error("Buffer lengths must match");
    if (r.length === 0) throw new Error("Buffers cannot be empty");
    return d.from(r.map((t, n) => r[n] ^ e[n]));
  }
  a(ws, "xorBuffers");
  function Zu(r) {
    return dr.createHash("sha256").update(r).digest();
  }
  a(Zu, "sha256");
  function Oe(r, e) {
    return dr.createHmac("sha256", r).update(e).digest();
  }
  a(Oe, "hmacSha256");
  function Ju(r, e, t) {
    for (var n = Oe(
      r,
      d.concat([e, d.from([0, 0, 0, 1])])
    ), i = n, s = 0; s < t - 1; s++) n = Oe(r, n), i = ws(i, n);
    return i;
  }
  a(Ju, "Hi");
  bs.exports = { startSession: $u, continueSession: Gu, finalizeSession: Ku };
});
var yr = {};
se(yr, { join: () => Xu });
function Xu(...r) {
  return r.join("/");
}
var mr = K(() => {
  "use strict";
  h();
  a(
    Xu,
    "join"
  );
});
var gr = {};
se(gr, { stat: () => ec });
function ec(r, e) {
  e(new Error("No filesystem"));
}
var wr = K(() => {
  "use strict";
  h();
  a(ec, "stat");
});
var br = {};
se(br, { default: () => tc });
var tc;
var xr = K(() => {
  "use strict";
  h();
  tc = {};
});
var vs = {};
se(vs, { StringDecoder: () => vr });
var Sr;
var vr;
var Ss = K(() => {
  "use strict";
  h();
  Sr = class Sr {
    constructor(e) {
      E(this, "td");
      this.td = new TextDecoder(e);
    }
    write(e) {
      return this.td.decode(e, { stream: true });
    }
    end(e) {
      return this.td.decode(e);
    }
  };
  a(Sr, "StringDecoder");
  vr = Sr;
});
var _s = T((Yh, Cs) => {
  "use strict";
  h();
  var { Transform: rc } = (xr(), O(br)), { StringDecoder: nc } = (Ss(), O(vs)), Se = Symbol(
    "last"
  ), It = Symbol("decoder");
  function ic(r, e, t) {
    let n;
    if (this.overflow) {
      if (n = this[It].write(r).split(
        this.matcher
      ), n.length === 1) return t();
      n.shift(), this.overflow = false;
    } else this[Se] += this[It].write(r), n = this[Se].split(this.matcher);
    this[Se] = n.pop();
    for (let i = 0; i < n.length; i++) try {
      As(this, this.mapper(n[i]));
    } catch (s) {
      return t(s);
    }
    if (this.overflow = this[Se].length > this.maxLength, this.overflow && !this.skipOverflow) {
      t(new Error(
        "maximum buffer reached"
      ));
      return;
    }
    t();
  }
  a(ic, "transform");
  function sc(r) {
    if (this[Se] += this[It].end(), this[Se])
      try {
        As(this, this.mapper(this[Se]));
      } catch (e) {
        return r(e);
      }
    r();
  }
  a(sc, "flush");
  function As(r, e) {
    e !== void 0 && r.push(e);
  }
  a(As, "push");
  function Es(r) {
    return r;
  }
  a(Es, "noop");
  function oc(r, e, t) {
    switch (r = r || /\r?\n/, e = e || Es, t = t || {}, arguments.length) {
      case 1:
        typeof r == "function" ? (e = r, r = /\r?\n/) : typeof r == "object" && !(r instanceof RegExp) && !r[Symbol.split] && (t = r, r = /\r?\n/);
        break;
      case 2:
        typeof r == "function" ? (t = e, e = r, r = /\r?\n/) : typeof e == "object" && (t = e, e = Es);
    }
    t = Object.assign({}, t), t.autoDestroy = true, t.transform = ic, t.flush = sc, t.readableObjectMode = true;
    let n = new rc(t);
    return n[Se] = "", n[It] = new nc("utf8"), n.matcher = r, n.mapper = e, n.maxLength = t.maxLength, n.skipOverflow = t.skipOverflow || false, n.overflow = false, n._destroy = function(i, s) {
      this._writableState.errorEmitted = false, s(i);
    }, n;
  }
  a(oc, "split");
  Cs.exports = oc;
});
var Ps = T((Xh, ye) => {
  "use strict";
  h();
  var Ts = (mr(), O(yr)), ac = (xr(), O(br)).Stream, uc = _s(), Is = (it(), O(nt)), cc = 5432, Pt = y.platform === "win32", st = y.stderr, lc = 56, fc = 7, hc = 61440, pc = 32768;
  function dc(r) {
    return (r & hc) == pc;
  }
  a(dc, "isRegFile");
  var Ue = ["host", "port", "database", "user", "password"], Er = Ue.length, yc = Ue[Er - 1];
  function Ar() {
    var r = st instanceof ac && st.writable === true;
    if (r) {
      var e = Array.prototype.slice.call(arguments).concat(`
`);
      st.write(Is.format.apply(Is, e));
    }
  }
  a(Ar, "warn");
  Object.defineProperty(ye.exports, "isWin", { get: a(function() {
    return Pt;
  }, "get"), set: a(function(r) {
    Pt = r;
  }, "set") });
  ye.exports.warnTo = function(r) {
    var e = st;
    return st = r, e;
  };
  ye.exports.getFileName = function(r) {
    var e = r || y.env, t = e.PGPASSFILE || (Pt ? Ts.join(e.APPDATA || "./", "postgresql", "pgpass.conf") : Ts.join(e.HOME || "./", ".pgpass"));
    return t;
  };
  ye.exports.usePgPass = function(r, e) {
    return Object.prototype.hasOwnProperty.call(y.env, "PGPASSWORD") ? false : Pt ? true : (e = e || "<unkn>", dc(r.mode) ? r.mode & (lc | fc) ? (Ar('WARNING: password file "%s" has group or world access; permissions should be u=rw (0600) or less', e), false) : true : (Ar('WARNING: password file "%s" is not a plain file', e), false));
  };
  var mc = ye.exports.match = function(r, e) {
    return Ue.slice(0, -1).reduce(function(t, n, i) {
      return i == 1 && Number(r[n] || cc) === Number(
        e[n]
      ) ? t && true : t && (e[n] === "*" || e[n] === r[n]);
    }, true);
  };
  ye.exports.getPassword = function(r, e, t) {
    var n, i = e.pipe(
      uc()
    );
    function s(c) {
      var l = gc(c);
      l && wc(l) && mc(r, l) && (n = l[yc], i.end());
    }
    a(s, "onLine");
    var o = a(function() {
      e.destroy(), t(n);
    }, "onEnd"), u = a(function(c) {
      e.destroy(), Ar("WARNING: error on reading file: %s", c), t(
        void 0
      );
    }, "onErr");
    e.on("error", u), i.on("data", s).on("end", o).on("error", u);
  };
  var gc = ye.exports.parseLine = function(r) {
    if (r.length < 11 || r.match(/^\s+#/)) return null;
    for (var e = "", t = "", n = 0, i = 0, s = 0, o = {}, u = false, c = a(
      function(f, m, g) {
        var w = r.substring(m, g);
        Object.hasOwnProperty.call(y.env, "PGPASS_NO_DEESCAPE") || (w = w.replace(/\\([:\\])/g, "$1")), o[Ue[f]] = w;
      },
      "addToObj"
    ), l = 0; l < r.length - 1; l += 1) {
      if (e = r.charAt(l + 1), t = r.charAt(
        l
      ), u = n == Er - 1, u) {
        c(n, i);
        break;
      }
      l >= 0 && e == ":" && t !== "\\" && (c(n, i, l + 1), i = l + 2, n += 1);
    }
    return o = Object.keys(o).length === Er ? o : null, o;
  }, wc = ye.exports.isValidEntry = function(r) {
    for (var e = { 0: function(o) {
      return o.length > 0;
    }, 1: function(o) {
      return o === "*" ? true : (o = Number(o), isFinite(o) && o > 0 && o < 9007199254740992 && Math.floor(o) === o);
    }, 2: function(o) {
      return o.length > 0;
    }, 3: function(o) {
      return o.length > 0;
    }, 4: function(o) {
      return o.length > 0;
    } }, t = 0; t < Ue.length; t += 1) {
      var n = e[t], i = r[Ue[t]] || "", s = n(i);
      if (!s) return false;
    }
    return true;
  };
});
var Ls = T((np, Cr) => {
  "use strict";
  h();
  var rp = (mr(), O(yr)), Rs = (wr(), O(gr)), Rt = Ps();
  Cr.exports = function(r, e) {
    var t = Rt.getFileName();
    Rs.stat(t, function(n, i) {
      if (n || !Rt.usePgPass(i, t)) return e(void 0);
      var s = Rs.createReadStream(
        t
      );
      Rt.getPassword(r, s, e);
    });
  };
  Cr.exports.warnTo = Rt.warnTo;
});
var Bs = {};
se(Bs, { default: () => bc });
var bc;
var Fs = K(() => {
  "use strict";
  h();
  bc = {};
});
var Ms = {};
se(Ms, { parse: () => xc });
function xc(r, e = false) {
  let { protocol: t } = new URL(r), n = "http:" + r.substring(
    t.length
  ), { username: i, password: s, host: o, hostname: u, port: c, pathname: l, search: f, searchParams: m, hash: g } = new URL(
    n
  );
  s = decodeURIComponent(s), i = decodeURIComponent(i), l = decodeURIComponent(l);
  let w = i + ":" + s, S = e ? Object.fromEntries(m.entries()) : f;
  return {
    href: r,
    protocol: t,
    auth: w,
    username: i,
    password: s,
    host: o,
    hostname: u,
    port: c,
    pathname: l,
    search: f,
    query: S,
    hash: g
  };
}
var ks = K(() => {
  "use strict";
  h();
  a(xc, "parse");
});
var Ir = T((up, Os) => {
  "use strict";
  h();
  var vc = (ks(), O(Ms)), _r = (wr(), O(gr));
  function Tr(r) {
    if (r.charAt(0) === "/") {
      var t = r.split(" ");
      return { host: t[0], database: t[1] };
    }
    var e = vc.parse(/ |%[^a-f0-9]|%[a-f0-9][^a-f0-9]/i.test(r) ? encodeURI(r).replace(/\%25(\d\d)/g, "%$1") : r, true), t = e.query;
    for (var n in t) Array.isArray(t[n]) && (t[n] = t[n][t[n].length - 1]);
    var i = (e.auth || ":").split(":");
    if (t.user = i[0], t.password = i.splice(1).join(
      ":"
    ), t.port = e.port, e.protocol == "socket:") return t.host = decodeURI(e.pathname), t.database = e.query.db, t.client_encoding = e.query.encoding, t;
    t.host || (t.host = e.hostname);
    var s = e.pathname;
    if (!t.host && s && /^%2f/i.test(s)) {
      var o = s.split("/");
      t.host = decodeURIComponent(o[0]), s = o.splice(1).join("/");
    }
    switch (s && s.charAt(
      0
    ) === "/" && (s = s.slice(1) || null), t.database = s && decodeURI(s), (t.ssl === "true" || t.ssl === "1") && (t.ssl = true), t.ssl === "0" && (t.ssl = false), (t.sslcert || t.sslkey || t.sslrootcert || t.sslmode) && (t.ssl = {}), t.sslcert && (t.ssl.cert = _r.readFileSync(t.sslcert).toString()), t.sslkey && (t.ssl.key = _r.readFileSync(t.sslkey).toString()), t.sslrootcert && (t.ssl.ca = _r.readFileSync(t.sslrootcert).toString()), t.sslmode) {
      case "disable": {
        t.ssl = false;
        break;
      }
      case "prefer":
      case "require":
      case "verify-ca":
      case "verify-full":
        break;
      case "no-verify": {
        t.ssl.rejectUnauthorized = false;
        break;
      }
    }
    return t;
  }
  a(Tr, "parse");
  Os.exports = Tr;
  Tr.parse = Tr;
});
var Lt = T((fp, Qs) => {
  "use strict";
  h();
  var Sc = (Fs(), O(Bs)), Ds = tt(), Us = Ir().parse, H = a(function(r, e, t) {
    return t === void 0 ? t = y.env["PG" + r.toUpperCase()] : t === false || (t = y.env[t]), e[r] || t || Ds[r];
  }, "val"), Ec = a(function() {
    switch (y.env.PGSSLMODE) {
      case "disable":
        return false;
      case "prefer":
      case "require":
      case "verify-ca":
      case "verify-full":
        return true;
      case "no-verify":
        return { rejectUnauthorized: false };
    }
    return Ds.ssl;
  }, "readSSLConfigFromEnvironment"), De = a(function(r) {
    return "'" + ("" + r).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
  }, "quoteParamValue"), te = a(function(r, e, t) {
    var n = e[t];
    n != null && r.push(t + "=" + De(n));
  }, "add"), Rr = class Rr {
    constructor(e) {
      e = typeof e == "string" ? Us(e) : e || {}, e.connectionString && (e = Object.assign({}, e, Us(e.connectionString))), this.user = H("user", e), this.database = H("database", e), this.database === void 0 && (this.database = this.user), this.port = parseInt(H("port", e), 10), this.host = H("host", e), Object.defineProperty(this, "password", {
        configurable: true,
        enumerable: false,
        writable: true,
        value: H("password", e)
      }), this.binary = H("binary", e), this.options = H("options", e), this.ssl = typeof e.ssl > "u" ? Ec() : e.ssl, typeof this.ssl == "string" && this.ssl === "true" && (this.ssl = true), this.ssl === "no-verify" && (this.ssl = { rejectUnauthorized: false }), this.ssl && this.ssl.key && Object.defineProperty(this.ssl, "key", { enumerable: false }), this.client_encoding = H("client_encoding", e), this.replication = H("replication", e), this.isDomainSocket = !(this.host || "").indexOf("/"), this.application_name = H("application_name", e, "PGAPPNAME"), this.fallback_application_name = H("fallback_application_name", e, false), this.statement_timeout = H("statement_timeout", e, false), this.lock_timeout = H("lock_timeout", e, false), this.idle_in_transaction_session_timeout = H("idle_in_transaction_session_timeout", e, false), this.query_timeout = H("query_timeout", e, false), e.connectionTimeoutMillis === void 0 ? this.connect_timeout = y.env.PGCONNECT_TIMEOUT || 0 : this.connect_timeout = Math.floor(e.connectionTimeoutMillis / 1e3), e.keepAlive === false ? this.keepalives = 0 : e.keepAlive === true && (this.keepalives = 1), typeof e.keepAliveInitialDelayMillis == "number" && (this.keepalives_idle = Math.floor(e.keepAliveInitialDelayMillis / 1e3));
    }
    getLibpqConnectionString(e) {
      var t = [];
      te(t, this, "user"), te(t, this, "password"), te(t, this, "port"), te(t, this, "application_name"), te(
        t,
        this,
        "fallback_application_name"
      ), te(t, this, "connect_timeout"), te(t, this, "options");
      var n = typeof this.ssl == "object" ? this.ssl : this.ssl ? { sslmode: this.ssl } : {};
      if (te(t, n, "sslmode"), te(t, n, "sslca"), te(t, n, "sslkey"), te(t, n, "sslcert"), te(t, n, "sslrootcert"), this.database && t.push("dbname=" + De(this.database)), this.replication && t.push("replication=" + De(this.replication)), this.host && t.push("host=" + De(this.host)), this.isDomainSocket) return e(null, t.join(" "));
      this.client_encoding && t.push("client_encoding=" + De(this.client_encoding)), Sc.lookup(this.host, function(i, s) {
        return i ? e(i, null) : (t.push("hostaddr=" + De(s)), e(null, t.join(" ")));
      });
    }
  };
  a(Rr, "ConnectionParameters");
  var Pr = Rr;
  Qs.exports = Pr;
});
var Ws = T((dp, Ns) => {
  "use strict";
  h();
  var Ac = Je(), qs = /^([A-Za-z]+)(?: (\d+))?(?: (\d+))?/, Br = class Br {
    constructor(e, t) {
      this.command = null, this.rowCount = null, this.oid = null, this.rows = [], this.fields = [], this._parsers = void 0, this._types = t, this.RowCtor = null, this.rowAsArray = e === "array", this.rowAsArray && (this.parseRow = this._parseRowAsArray);
    }
    addCommandComplete(e) {
      var t;
      e.text ? t = qs.exec(e.text) : t = qs.exec(e.command), t && (this.command = t[1], t[3] ? (this.oid = parseInt(
        t[2],
        10
      ), this.rowCount = parseInt(t[3], 10)) : t[2] && (this.rowCount = parseInt(t[2], 10)));
    }
    _parseRowAsArray(e) {
      for (var t = new Array(
        e.length
      ), n = 0, i = e.length; n < i; n++) {
        var s = e[n];
        s !== null ? t[n] = this._parsers[n](s) : t[n] = null;
      }
      return t;
    }
    parseRow(e) {
      for (var t = {}, n = 0, i = e.length; n < i; n++) {
        var s = e[n], o = this.fields[n].name;
        s !== null ? t[o] = this._parsers[n](
          s
        ) : t[o] = null;
      }
      return t;
    }
    addRow(e) {
      this.rows.push(e);
    }
    addFields(e) {
      this.fields = e, this.fields.length && (this._parsers = new Array(e.length));
      for (var t = 0; t < e.length; t++) {
        var n = e[t];
        this._types ? this._parsers[t] = this._types.getTypeParser(n.dataTypeID, n.format || "text") : this._parsers[t] = Ac.getTypeParser(n.dataTypeID, n.format || "text");
      }
    }
  };
  a(Br, "Result");
  var Lr = Br;
  Ns.exports = Lr;
});
var Gs = T((gp, $s) => {
  "use strict";
  h();
  var { EventEmitter: Cc } = ve(), Hs = Ws(), js = rt(), Mr = class Mr extends Cc {
    constructor(e, t, n) {
      super(), e = js.normalizeQueryConfig(e, t, n), this.text = e.text, this.values = e.values, this.rows = e.rows, this.types = e.types, this.name = e.name, this.binary = e.binary, this.portal = e.portal || "", this.callback = e.callback, this._rowMode = e.rowMode, y.domain && e.callback && (this.callback = y.domain.bind(e.callback)), this._result = new Hs(this._rowMode, this.types), this._results = this._result, this.isPreparedStatement = false, this._canceledDueToError = false, this._promise = null;
    }
    requiresPreparation() {
      return this.name || this.rows ? true : !this.text || !this.values ? false : this.values.length > 0;
    }
    _checkForMultirow() {
      this._result.command && (Array.isArray(this._results) || (this._results = [this._result]), this._result = new Hs(this._rowMode, this.types), this._results.push(this._result));
    }
    handleRowDescription(e) {
      this._checkForMultirow(), this._result.addFields(e.fields), this._accumulateRows = this.callback || !this.listeners("row").length;
    }
    handleDataRow(e) {
      let t;
      if (!this._canceledDueToError) {
        try {
          t = this._result.parseRow(
            e.fields
          );
        } catch (n) {
          this._canceledDueToError = n;
          return;
        }
        this.emit("row", t, this._result), this._accumulateRows && this._result.addRow(t);
      }
    }
    handleCommandComplete(e, t) {
      this._checkForMultirow(), this._result.addCommandComplete(
        e
      ), this.rows && t.sync();
    }
    handleEmptyQuery(e) {
      this.rows && e.sync();
    }
    handleError(e, t) {
      if (this._canceledDueToError && (e = this._canceledDueToError, this._canceledDueToError = false), this.callback) return this.callback(e);
      this.emit("error", e);
    }
    handleReadyForQuery(e) {
      if (this._canceledDueToError) return this.handleError(
        this._canceledDueToError,
        e
      );
      if (this.callback) try {
        this.callback(null, this._results);
      } catch (t) {
        y.nextTick(() => {
          throw t;
        });
      }
      this.emit(
        "end",
        this._results
      );
    }
    submit(e) {
      if (typeof this.text != "string" && typeof this.name != "string") return new Error(
        "A query must have either text or a name. Supplying neither is unsupported."
      );
      let t = e.parsedStatements[this.name];
      return this.text && t && this.text !== t ? new Error(`Prepared statements must be unique - '${this.name}' was used for a different statement`) : this.values && !Array.isArray(this.values) ? new Error("Query values must be an array") : (this.requiresPreparation() ? this.prepare(e) : e.query(this.text), null);
    }
    hasBeenParsed(e) {
      return this.name && e.parsedStatements[this.name];
    }
    handlePortalSuspended(e) {
      this._getRows(e, this.rows);
    }
    _getRows(e, t) {
      e.execute({ portal: this.portal, rows: t }), t ? e.flush() : e.sync();
    }
    prepare(e) {
      this.isPreparedStatement = true, this.hasBeenParsed(e) || e.parse({ text: this.text, name: this.name, types: this.types });
      try {
        e.bind({ portal: this.portal, statement: this.name, values: this.values, binary: this.binary, valueMapper: js.prepareValue });
      } catch (t) {
        this.handleError(t, e);
        return;
      }
      e.describe({ type: "P", name: this.portal || "" }), this._getRows(e, this.rows);
    }
    handleCopyInResponse(e) {
      e.sendCopyFail("No source stream defined");
    }
    handleCopyData(e, t) {
    }
  };
  a(Mr, "Query");
  var Fr = Mr;
  $s.exports = Fr;
});
var ln = T((_) => {
  "use strict";
  h();
  Object.defineProperty(_, "__esModule", { value: true });
  _.NoticeMessage = _.DataRowMessage = _.CommandCompleteMessage = _.ReadyForQueryMessage = _.NotificationResponseMessage = _.BackendKeyDataMessage = _.AuthenticationMD5Password = _.ParameterStatusMessage = _.ParameterDescriptionMessage = _.RowDescriptionMessage = _.Field = _.CopyResponse = _.CopyDataMessage = _.DatabaseError = _.copyDone = _.emptyQuery = _.replicationStart = _.portalSuspended = _.noData = _.closeComplete = _.bindComplete = _.parseComplete = void 0;
  _.parseComplete = { name: "parseComplete", length: 5 };
  _.bindComplete = { name: "bindComplete", length: 5 };
  _.closeComplete = { name: "closeComplete", length: 5 };
  _.noData = { name: "noData", length: 5 };
  _.portalSuspended = { name: "portalSuspended", length: 5 };
  _.replicationStart = { name: "replicationStart", length: 4 };
  _.emptyQuery = { name: "emptyQuery", length: 4 };
  _.copyDone = { name: "copyDone", length: 4 };
  var zr = class zr extends Error {
    constructor(e, t, n) {
      super(e), this.length = t, this.name = n;
    }
  };
  a(zr, "DatabaseError");
  var kr = zr;
  _.DatabaseError = kr;
  var Yr = class Yr {
    constructor(e, t) {
      this.length = e, this.chunk = t, this.name = "copyData";
    }
  };
  a(Yr, "CopyDataMessage");
  var Or = Yr;
  _.CopyDataMessage = Or;
  var Zr = class Zr {
    constructor(e, t, n, i) {
      this.length = e, this.name = t, this.binary = n, this.columnTypes = new Array(i);
    }
  };
  a(Zr, "CopyResponse");
  var Ur = Zr;
  _.CopyResponse = Ur;
  var Jr = class Jr {
    constructor(e, t, n, i, s, o, u) {
      this.name = e, this.tableID = t, this.columnID = n, this.dataTypeID = i, this.dataTypeSize = s, this.dataTypeModifier = o, this.format = u;
    }
  };
  a(Jr, "Field");
  var Dr = Jr;
  _.Field = Dr;
  var Xr = class Xr {
    constructor(e, t) {
      this.length = e, this.fieldCount = t, this.name = "rowDescription", this.fields = new Array(this.fieldCount);
    }
  };
  a(Xr, "RowDescriptionMessage");
  var Qr = Xr;
  _.RowDescriptionMessage = Qr;
  var en = class en {
    constructor(e, t) {
      this.length = e, this.parameterCount = t, this.name = "parameterDescription", this.dataTypeIDs = new Array(this.parameterCount);
    }
  };
  a(en, "ParameterDescriptionMessage");
  var qr = en;
  _.ParameterDescriptionMessage = qr;
  var tn = class tn {
    constructor(e, t, n) {
      this.length = e, this.parameterName = t, this.parameterValue = n, this.name = "parameterStatus";
    }
  };
  a(tn, "ParameterStatusMessage");
  var Nr = tn;
  _.ParameterStatusMessage = Nr;
  var rn = class rn {
    constructor(e, t) {
      this.length = e, this.salt = t, this.name = "authenticationMD5Password";
    }
  };
  a(rn, "AuthenticationMD5Password");
  var Wr = rn;
  _.AuthenticationMD5Password = Wr;
  var nn = class nn {
    constructor(e, t, n) {
      this.length = e, this.processID = t, this.secretKey = n, this.name = "backendKeyData";
    }
  };
  a(nn, "BackendKeyDataMessage");
  var Hr = nn;
  _.BackendKeyDataMessage = Hr;
  var sn = class sn {
    constructor(e, t, n, i) {
      this.length = e, this.processId = t, this.channel = n, this.payload = i, this.name = "notification";
    }
  };
  a(sn, "NotificationResponseMessage");
  var jr = sn;
  _.NotificationResponseMessage = jr;
  var on = class on {
    constructor(e, t) {
      this.length = e, this.status = t, this.name = "readyForQuery";
    }
  };
  a(on, "ReadyForQueryMessage");
  var $r = on;
  _.ReadyForQueryMessage = $r;
  var an = class an {
    constructor(e, t) {
      this.length = e, this.text = t, this.name = "commandComplete";
    }
  };
  a(an, "CommandCompleteMessage");
  var Gr = an;
  _.CommandCompleteMessage = Gr;
  var un = class un {
    constructor(e, t) {
      this.length = e, this.fields = t, this.name = "dataRow", this.fieldCount = t.length;
    }
  };
  a(un, "DataRowMessage");
  var Kr = un;
  _.DataRowMessage = Kr;
  var cn = class cn {
    constructor(e, t) {
      this.length = e, this.message = t, this.name = "notice";
    }
  };
  a(cn, "NoticeMessage");
  var Vr = cn;
  _.NoticeMessage = Vr;
});
var Ks = T((Bt) => {
  "use strict";
  h();
  Object.defineProperty(Bt, "__esModule", { value: true });
  Bt.Writer = void 0;
  var hn = class hn {
    constructor(e = 256) {
      this.size = e, this.offset = 5, this.headerPosition = 0, this.buffer = d.allocUnsafe(e);
    }
    ensure(e) {
      if (this.buffer.length - this.offset < e) {
        let n = this.buffer, i = n.length + (n.length >> 1) + e;
        this.buffer = d.allocUnsafe(i), n.copy(
          this.buffer
        );
      }
    }
    addInt32(e) {
      return this.ensure(4), this.buffer[this.offset++] = e >>> 24 & 255, this.buffer[this.offset++] = e >>> 16 & 255, this.buffer[this.offset++] = e >>> 8 & 255, this.buffer[this.offset++] = e >>> 0 & 255, this;
    }
    addInt16(e) {
      return this.ensure(2), this.buffer[this.offset++] = e >>> 8 & 255, this.buffer[this.offset++] = e >>> 0 & 255, this;
    }
    addCString(e) {
      if (!e) this.ensure(1);
      else {
        let t = d.byteLength(e);
        this.ensure(t + 1), this.buffer.write(e, this.offset, "utf-8"), this.offset += t;
      }
      return this.buffer[this.offset++] = 0, this;
    }
    addString(e = "") {
      let t = d.byteLength(e);
      return this.ensure(t), this.buffer.write(e, this.offset), this.offset += t, this;
    }
    addInt32PrefixedString(e) {
      let t = d.byteLength(e);
      this.ensure(4 + t);
      let n = this.buffer, i = this.offset;
      return n[i++] = t >>> 24 & 255, n[i++] = t >>> 16 & 255, n[i++] = t >>> 8 & 255, n[i++] = t >>> 0 & 255, n.write(e, i, "utf-8"), this.offset = i + t, this;
    }
    add(e) {
      return this.ensure(e.length), e.copy(this.buffer, this.offset), this.offset += e.length, this;
    }
    join(e) {
      if (e) {
        this.buffer[this.headerPosition] = e;
        let t = this.offset - (this.headerPosition + 1);
        this.buffer.writeInt32BE(t, this.headerPosition + 1);
      }
      return this.buffer.slice(e ? 0 : 5, this.offset);
    }
    flush(e) {
      let t = this.join(e);
      return this.offset = 5, this.headerPosition = 0, this.buffer = d.allocUnsafe(this.size), t;
    }
    clear() {
      this.offset = 5, this.headerPosition = 0;
    }
  };
  a(hn, "Writer");
  var fn = hn;
  Bt.Writer = fn;
});
var zs = T((Mt) => {
  "use strict";
  h();
  Object.defineProperty(Mt, "__esModule", { value: true });
  Mt.serialize = void 0;
  var pn = Ks(), L = new pn.Writer(), _c = a((r) => {
    L.addInt16(3).addInt16(0);
    for (let n of Object.keys(r)) L.addCString(
      n
    ).addCString(r[n]);
    L.addCString("client_encoding").addCString("UTF8");
    let e = L.addCString("").flush(), t = e.length + 4;
    return new pn.Writer().addInt32(t).add(e).flush();
  }, "startup"), Tc = a(() => {
    let r = d.allocUnsafe(
      8
    );
    return r.writeInt32BE(8, 0), r.writeInt32BE(80877103, 4), r;
  }, "requestSsl"), Ic = a((r) => L.addCString(r).flush(
    112
  ), "password"), Pc = a(function(r, e) {
    return L.addCString(r).addInt32PrefixedString(e), L.flush(112);
  }, "sendSASLInitialResponseMessage"), Rc = a(function(r) {
    return L.addString(r).flush(112);
  }, "sendSCRAMClientFinalMessage"), Lc = a((r) => L.addCString(r).flush(81), "query"), Vs = [], Bc = a((r) => {
    let e = r.name || "";
    e.length > 63 && (console.error("Warning! Postgres only supports 63 characters for query names."), console.error("You supplied %s (%s)", e, e.length), console.error("This can cause conflicts and silent errors executing queries"));
    let t = r.types || Vs, n = t.length, i = L.addCString(e).addCString(r.text).addInt16(n);
    for (let s = 0; s < n; s++) i.addInt32(t[s]);
    return L.flush(80);
  }, "parse"), Qe = new pn.Writer(), Fc = a(function(r, e) {
    for (let t = 0; t < r.length; t++) {
      let n = e ? e(r[t], t) : r[t];
      n == null ? (L.addInt16(0), Qe.addInt32(-1)) : n instanceof d ? (L.addInt16(
        1
      ), Qe.addInt32(n.length), Qe.add(n)) : (L.addInt16(0), Qe.addInt32PrefixedString(n));
    }
  }, "writeValues"), Mc = a(
    (r = {}) => {
      let e = r.portal || "", t = r.statement || "", n = r.binary || false, i = r.values || Vs, s = i.length;
      L.addCString(
        e
      ).addCString(t), L.addInt16(s);
      try {
        Fc(i, r.valueMapper);
      } catch (o) {
        throw L.clear(), Qe.clear(), o;
      }
      return L.addInt16(s), L.add(Qe.flush()), L.addInt16(1), L.addInt16(n ? 1 : 0), L.flush(66);
    },
    "bind"
  ), kc = d.from([
    69,
    0,
    0,
    0,
    9,
    0,
    0,
    0,
    0,
    0
  ]), Oc = a((r) => {
    if (!r || !r.portal && !r.rows) return kc;
    let e = r.portal || "", t = r.rows || 0, n = d.byteLength(
      e
    ), i = 4 + n + 1 + 4, s = d.allocUnsafe(1 + i);
    return s[0] = 69, s.writeInt32BE(i, 1), s.write(e, 5, "utf-8"), s[n + 5] = 0, s.writeUInt32BE(t, s.length - 4), s;
  }, "execute"), Uc = a((r, e) => {
    let t = d.allocUnsafe(16);
    return t.writeInt32BE(
      16,
      0
    ), t.writeInt16BE(1234, 4), t.writeInt16BE(5678, 6), t.writeInt32BE(r, 8), t.writeInt32BE(e, 12), t;
  }, "cancel"), dn = a((r, e) => {
    let n = 4 + d.byteLength(e) + 1, i = d.allocUnsafe(1 + n);
    return i[0] = r, i.writeInt32BE(n, 1), i.write(e, 5, "utf-8"), i[n] = 0, i;
  }, "cstringMessage"), Dc = L.addCString("P").flush(68), Qc = L.addCString("S").flush(68), qc = a((r) => r.name ? dn(68, `${r.type}${r.name || ""}`) : r.type === "P" ? Dc : Qc, "describe"), Nc = a((r) => {
    let e = `${r.type}${r.name || ""}`;
    return dn(67, e);
  }, "close"), Wc = a((r) => L.add(r).flush(100), "copyData"), Hc = a((r) => dn(
    102,
    r
  ), "copyFail"), Ft = a((r) => d.from([r, 0, 0, 0, 4]), "codeOnlyBuffer"), jc = Ft(72), $c = Ft(83), Gc = Ft(88), Kc = Ft(99), Vc = {
    startup: _c,
    password: Ic,
    requestSsl: Tc,
    sendSASLInitialResponseMessage: Pc,
    sendSCRAMClientFinalMessage: Rc,
    query: Lc,
    parse: Bc,
    bind: Mc,
    execute: Oc,
    describe: qc,
    close: Nc,
    flush: a(() => jc, "flush"),
    sync: a(() => $c, "sync"),
    end: a(() => Gc, "end"),
    copyData: Wc,
    copyDone: a(() => Kc, "copyDone"),
    copyFail: Hc,
    cancel: Uc
  };
  Mt.serialize = Vc;
});
var Ys = T((kt) => {
  "use strict";
  h();
  Object.defineProperty(kt, "__esModule", { value: true });
  kt.BufferReader = void 0;
  var mn = class mn {
    constructor(e = 0) {
      this.offset = e, this.buffer = d.allocUnsafe(0), this.encoding = "utf-8";
    }
    setBuffer(e, t) {
      this.offset = e, this.buffer = t;
    }
    int16() {
      let e = this.buffer.readInt16BE(this.offset);
      return this.offset += 2, e;
    }
    byte() {
      let e = this.buffer[this.offset];
      return this.offset++, e;
    }
    int32() {
      let e = this.buffer.readInt32BE(
        this.offset
      );
      return this.offset += 4, e;
    }
    uint32() {
      let e = this.buffer.readUInt32BE(this.offset);
      return this.offset += 4, e;
    }
    string(e) {
      let t = this.buffer.toString(this.encoding, this.offset, this.offset + e);
      return this.offset += e, t;
    }
    cstring() {
      let e = this.offset, t = e;
      for (; this.buffer[t++]; ) ;
      return this.offset = t, this.buffer.toString(this.encoding, e, t - 1);
    }
    bytes(e) {
      let t = this.buffer.slice(this.offset, this.offset + e);
      return this.offset += e, t;
    }
  };
  a(mn, "BufferReader");
  var yn = mn;
  kt.BufferReader = yn;
});
var eo = T((Ot) => {
  "use strict";
  h();
  Object.defineProperty(Ot, "__esModule", { value: true });
  Ot.Parser = void 0;
  var F = ln(), zc = Ys(), wn = 1, Yc = 4, Zs = wn + Yc, Z = -1, gn = d.allocUnsafe(0), xn = class xn {
    constructor(e) {
      if (this.buffer = gn, this.bufferLength = 0, this.bufferOffset = 0, this.reader = new zc.BufferReader(), e?.mode === "binary") throw new Error(
        "Binary mode not supported yet"
      );
      this.mode = e?.mode || "text";
    }
    parse(e, t) {
      this.mergeBuffer(e);
      let n = this.bufferOffset + this.bufferLength, i = this.bufferOffset;
      for (; i + Zs <= n; ) {
        let s = this.buffer[i], o = this.buffer.readUInt32BE(i + wn), u = wn + o;
        if (u + i <= n) {
          let c = this.handlePacket(i + Zs, s, o, this.buffer);
          t(c), i += u;
        } else break;
      }
      i === n ? (this.buffer = gn, this.bufferLength = 0, this.bufferOffset = 0) : (this.bufferLength = n - i, this.bufferOffset = i);
    }
    mergeBuffer(e) {
      if (this.bufferLength > 0) {
        let t = this.bufferLength + e.byteLength;
        if (t + this.bufferOffset > this.buffer.byteLength) {
          let i;
          if (t <= this.buffer.byteLength && this.bufferOffset >= this.bufferLength) i = this.buffer;
          else {
            let s = this.buffer.byteLength * 2;
            for (; t >= s; ) s *= 2;
            i = d.allocUnsafe(s);
          }
          this.buffer.copy(i, 0, this.bufferOffset, this.bufferOffset + this.bufferLength), this.buffer = i, this.bufferOffset = 0;
        }
        e.copy(
          this.buffer,
          this.bufferOffset + this.bufferLength
        ), this.bufferLength = t;
      } else this.buffer = e, this.bufferOffset = 0, this.bufferLength = e.byteLength;
    }
    handlePacket(e, t, n, i) {
      let { reader: s } = this;
      s.setBuffer(e, i);
      let o;
      switch (t) {
        case 50:
          o = F.bindComplete;
          break;
        case 49:
          o = F.parseComplete;
          break;
        case 51:
          o = F.closeComplete;
          break;
        case 110:
          o = F.noData;
          break;
        case 115:
          o = F.portalSuspended;
          break;
        case 99:
          o = F.copyDone;
          break;
        case 87:
          o = F.replicationStart;
          break;
        case 73:
          o = F.emptyQuery;
          break;
        case 68:
          o = ol(s);
          break;
        case 67:
          o = Jc(s);
          break;
        case 90:
          o = Zc(s);
          break;
        case 65:
          o = rl(s);
          break;
        case 82:
          o = cl(s, n);
          break;
        case 83:
          o = al(s);
          break;
        case 75:
          o = ul(s);
          break;
        case 69:
          o = Js(s, "error");
          break;
        case 78:
          o = Js(s, "notice");
          break;
        case 84:
          o = nl(s);
          break;
        case 116:
          o = sl(s);
          break;
        case 71:
          o = el(
            s
          );
          break;
        case 72:
          o = tl(s);
          break;
        case 100:
          o = Xc(s, n);
          break;
        default:
          return new F.DatabaseError("received invalid response: " + t.toString(16), n, "error");
      }
      return s.setBuffer(0, gn), o.length = n, o;
    }
  };
  a(xn, "Parser");
  var bn = xn;
  Ot.Parser = bn;
  var Zc = a((r) => {
    let e = r.string(1);
    return new F.ReadyForQueryMessage(Z, e);
  }, "parseReadyForQueryMessage"), Jc = a((r) => {
    let e = r.cstring();
    return new F.CommandCompleteMessage(Z, e);
  }, "parseCommandCompleteMessage"), Xc = a((r, e) => {
    let t = r.bytes(e - 4);
    return new F.CopyDataMessage(Z, t);
  }, "parseCopyData"), el = a((r) => Xs(r, "copyInResponse"), "parseCopyInMessage"), tl = a((r) => Xs(r, "copyOutResponse"), "parseCopyOutMessage"), Xs = a((r, e) => {
    let t = r.byte() !== 0, n = r.int16(), i = new F.CopyResponse(Z, e, t, n);
    for (let s = 0; s < n; s++) i.columnTypes[s] = r.int16();
    return i;
  }, "parseCopyMessage"), rl = a((r) => {
    let e = r.int32(), t = r.cstring(), n = r.cstring();
    return new F.NotificationResponseMessage(Z, e, t, n);
  }, "parseNotificationMessage"), nl = a((r) => {
    let e = r.int16(), t = new F.RowDescriptionMessage(Z, e);
    for (let n = 0; n < e; n++) t.fields[n] = il(r);
    return t;
  }, "parseRowDescriptionMessage"), il = a((r) => {
    let e = r.cstring(), t = r.uint32(), n = r.int16(), i = r.uint32(), s = r.int16(), o = r.int32(), u = r.int16() === 0 ? "text" : "binary";
    return new F.Field(e, t, n, i, s, o, u);
  }, "parseField"), sl = a((r) => {
    let e = r.int16(), t = new F.ParameterDescriptionMessage(Z, e);
    for (let n = 0; n < e; n++) t.dataTypeIDs[n] = r.uint32();
    return t;
  }, "parseParameterDescriptionMessage"), ol = a((r) => {
    let e = r.int16(), t = new Array(e);
    for (let n = 0; n < e; n++) {
      let i = r.int32();
      t[n] = i === -1 ? null : r.string(i);
    }
    return new F.DataRowMessage(Z, t);
  }, "parseDataRowMessage"), al = a((r) => {
    let e = r.cstring(), t = r.cstring();
    return new F.ParameterStatusMessage(Z, e, t);
  }, "parseParameterStatusMessage"), ul = a((r) => {
    let e = r.int32(), t = r.int32();
    return new F.BackendKeyDataMessage(
      Z,
      e,
      t
    );
  }, "parseBackendKeyData"), cl = a((r, e) => {
    let t = r.int32(), n = { name: "authenticationOk", length: e };
    switch (t) {
      case 0:
        break;
      case 3:
        n.length === 8 && (n.name = "authenticationCleartextPassword");
        break;
      case 5:
        if (n.length === 12) {
          n.name = "authenticationMD5Password";
          let i = r.bytes(4);
          return new F.AuthenticationMD5Password(Z, i);
        }
        break;
      case 10:
        {
          n.name = "authenticationSASL", n.mechanisms = [];
          let i;
          do
            i = r.cstring(), i && n.mechanisms.push(i);
          while (i);
        }
        break;
      case 11:
        n.name = "authenticationSASLContinue", n.data = r.string(e - 8);
        break;
      case 12:
        n.name = "authenticationSASLFinal", n.data = r.string(e - 8);
        break;
      default:
        throw new Error("Unknown authenticationOk message type " + t);
    }
    return n;
  }, "parseAuthenticationResponse"), Js = a((r, e) => {
    let t = {}, n = r.string(1);
    for (; n !== "\0"; ) t[n] = r.cstring(), n = r.string(1);
    let i = t.M, s = e === "notice" ? new F.NoticeMessage(Z, i) : new F.DatabaseError(
      i,
      Z,
      e
    );
    return s.severity = t.S, s.code = t.C, s.detail = t.D, s.hint = t.H, s.position = t.P, s.internalPosition = t.p, s.internalQuery = t.q, s.where = t.W, s.schema = t.s, s.table = t.t, s.column = t.c, s.dataType = t.d, s.constraint = t.n, s.file = t.F, s.line = t.L, s.routine = t.R, s;
  }, "parseErrorMessage");
});
var vn = T((_e) => {
  "use strict";
  h();
  Object.defineProperty(_e, "__esModule", { value: true });
  _e.DatabaseError = _e.serialize = void 0;
  _e.parse = pl;
  var ll = ln();
  Object.defineProperty(_e, "DatabaseError", { enumerable: true, get: a(
    function() {
      return ll.DatabaseError;
    },
    "get"
  ) });
  var fl = zs();
  Object.defineProperty(_e, "serialize", {
    enumerable: true,
    get: a(function() {
      return fl.serialize;
    }, "get")
  });
  var hl = eo();
  function pl(r, e) {
    let t = new hl.Parser();
    return r.on("data", (n) => t.parse(n, e)), new Promise((n) => r.on("end", () => n()));
  }
  a(pl, "parse");
});
var to = {};
se(to, { connect: () => dl });
function dl({ socket: r, servername: e }) {
  return r.startTls(e), r;
}
var ro = K(
  () => {
    "use strict";
    h();
    a(dl, "connect");
  }
);
var An = T((qp, so) => {
  "use strict";
  h();
  var no = (Ge(), O(Ti)), yl = ve().EventEmitter, { parse: ml, serialize: D } = vn(), io = D.flush(), gl = D.sync(), wl = D.end(), En = class En extends yl {
    constructor(e) {
      super(), e = e || {}, this.stream = e.stream || new no.Socket(), this._keepAlive = e.keepAlive, this._keepAliveInitialDelayMillis = e.keepAliveInitialDelayMillis, this.lastBuffer = false, this.parsedStatements = {}, this.ssl = e.ssl || false, this._ending = false, this._emitMessage = false;
      var t = this;
      this.on("newListener", function(n) {
        n === "message" && (t._emitMessage = true);
      });
    }
    connect(e, t) {
      var n = this;
      this._connecting = true, this.stream.setNoDelay(true), this.stream.connect(e, t), this.stream.once("connect", function() {
        n._keepAlive && n.stream.setKeepAlive(true, n._keepAliveInitialDelayMillis), n.emit("connect");
      });
      let i = a(function(s) {
        n._ending && (s.code === "ECONNRESET" || s.code === "EPIPE") || n.emit("error", s);
      }, "reportStreamError");
      if (this.stream.on("error", i), this.stream.on("close", function() {
        n.emit("end");
      }), !this.ssl) return this.attachListeners(
        this.stream
      );
      this.stream.once("data", function(s) {
        var o = s.toString("utf8");
        switch (o) {
          case "S":
            break;
          case "N":
            return n.stream.end(), n.emit("error", new Error("The server does not support SSL connections"));
          default:
            return n.stream.end(), n.emit("error", new Error("There was an error establishing an SSL connection"));
        }
        var u = (ro(), O(to));
        let c = { socket: n.stream };
        n.ssl !== true && (Object.assign(c, n.ssl), "key" in n.ssl && (c.key = n.ssl.key)), no.isIP(t) === 0 && (c.servername = t);
        try {
          n.stream = u.connect(c);
        } catch (l) {
          return n.emit(
            "error",
            l
          );
        }
        n.attachListeners(n.stream), n.stream.on("error", i), n.emit("sslconnect");
      });
    }
    attachListeners(e) {
      e.on(
        "end",
        () => {
          this.emit("end");
        }
      ), ml(e, (t) => {
        var n = t.name === "error" ? "errorMessage" : t.name;
        this._emitMessage && this.emit("message", t), this.emit(n, t);
      });
    }
    requestSsl() {
      this.stream.write(D.requestSsl());
    }
    startup(e) {
      this.stream.write(D.startup(e));
    }
    cancel(e, t) {
      this._send(D.cancel(e, t));
    }
    password(e) {
      this._send(D.password(e));
    }
    sendSASLInitialResponseMessage(e, t) {
      this._send(D.sendSASLInitialResponseMessage(e, t));
    }
    sendSCRAMClientFinalMessage(e) {
      this._send(D.sendSCRAMClientFinalMessage(
        e
      ));
    }
    _send(e) {
      return this.stream.writable ? this.stream.write(e) : false;
    }
    query(e) {
      this._send(D.query(e));
    }
    parse(e) {
      this._send(D.parse(e));
    }
    bind(e) {
      this._send(D.bind(e));
    }
    execute(e) {
      this._send(D.execute(e));
    }
    flush() {
      this.stream.writable && this.stream.write(io);
    }
    sync() {
      this._ending = true, this._send(io), this._send(gl);
    }
    ref() {
      this.stream.ref();
    }
    unref() {
      this.stream.unref();
    }
    end() {
      if (this._ending = true, !this._connecting || !this.stream.writable) {
        this.stream.end();
        return;
      }
      return this.stream.write(wl, () => {
        this.stream.end();
      });
    }
    close(e) {
      this._send(D.close(e));
    }
    describe(e) {
      this._send(D.describe(e));
    }
    sendCopyFromChunk(e) {
      this._send(D.copyData(e));
    }
    endCopyFrom() {
      this._send(D.copyDone());
    }
    sendCopyFail(e) {
      this._send(D.copyFail(e));
    }
  };
  a(En, "Connection");
  var Sn = En;
  so.exports = Sn;
});
var uo = T((jp, ao) => {
  "use strict";
  h();
  var bl = ve().EventEmitter, Hp = (it(), O(nt)), xl = rt(), Cn = xs(), vl = Ls(), Sl = _t(), El = Lt(), oo = Gs(), Al = tt(), Cl = An(), _n = class _n extends bl {
    constructor(e) {
      super(), this.connectionParameters = new El(e), this.user = this.connectionParameters.user, this.database = this.connectionParameters.database, this.port = this.connectionParameters.port, this.host = this.connectionParameters.host, Object.defineProperty(
        this,
        "password",
        { configurable: true, enumerable: false, writable: true, value: this.connectionParameters.password }
      ), this.replication = this.connectionParameters.replication;
      var t = e || {};
      this._Promise = t.Promise || b.Promise, this._types = new Sl(t.types), this._ending = false, this._connecting = false, this._connected = false, this._connectionError = false, this._queryable = true, this.connection = t.connection || new Cl({ stream: t.stream, ssl: this.connectionParameters.ssl, keepAlive: t.keepAlive || false, keepAliveInitialDelayMillis: t.keepAliveInitialDelayMillis || 0, encoding: this.connectionParameters.client_encoding || "utf8" }), this.queryQueue = [], this.binary = t.binary || Al.binary, this.processID = null, this.secretKey = null, this.ssl = this.connectionParameters.ssl || false, this.ssl && this.ssl.key && Object.defineProperty(this.ssl, "key", { enumerable: false }), this._connectionTimeoutMillis = t.connectionTimeoutMillis || 0;
    }
    _errorAllQueries(e) {
      let t = a((n) => {
        y.nextTick(() => {
          n.handleError(e, this.connection);
        });
      }, "enqueueError");
      this.activeQuery && (t(this.activeQuery), this.activeQuery = null), this.queryQueue.forEach(t), this.queryQueue.length = 0;
    }
    _connect(e) {
      var t = this, n = this.connection;
      if (this._connectionCallback = e, this._connecting || this._connected) {
        let i = new Error("Client has already been connected. You cannot reuse a client.");
        y.nextTick(
          () => {
            e(i);
          }
        );
        return;
      }
      this._connecting = true, this.connectionTimeoutHandle, this._connectionTimeoutMillis > 0 && (this.connectionTimeoutHandle = setTimeout(() => {
        n._ending = true, n.stream.destroy(new Error("timeout expired"));
      }, this._connectionTimeoutMillis)), this.host && this.host.indexOf("/") === 0 ? n.connect(this.host + "/.s.PGSQL." + this.port) : n.connect(this.port, this.host), n.on("connect", function() {
        t.ssl ? n.requestSsl() : n.startup(t.getStartupConf());
      }), n.on("sslconnect", function() {
        n.startup(t.getStartupConf());
      }), this._attachListeners(
        n
      ), n.once("end", () => {
        let i = this._ending ? new Error("Connection terminated") : new Error("Connection terminated unexpectedly");
        clearTimeout(this.connectionTimeoutHandle), this._errorAllQueries(i), this._ending || (this._connecting && !this._connectionError ? this._connectionCallback ? this._connectionCallback(i) : this._handleErrorEvent(i) : this._connectionError || this._handleErrorEvent(i)), y.nextTick(() => {
          this.emit("end");
        });
      });
    }
    connect(e) {
      if (e) {
        this._connect(e);
        return;
      }
      return new this._Promise((t, n) => {
        this._connect((i) => {
          i ? n(i) : t();
        });
      });
    }
    _attachListeners(e) {
      e.on("authenticationCleartextPassword", this._handleAuthCleartextPassword.bind(this)), e.on("authenticationMD5Password", this._handleAuthMD5Password.bind(this)), e.on("authenticationSASL", this._handleAuthSASL.bind(this)), e.on("authenticationSASLContinue", this._handleAuthSASLContinue.bind(this)), e.on("authenticationSASLFinal", this._handleAuthSASLFinal.bind(this)), e.on("backendKeyData", this._handleBackendKeyData.bind(this)), e.on("error", this._handleErrorEvent.bind(this)), e.on("errorMessage", this._handleErrorMessage.bind(this)), e.on("readyForQuery", this._handleReadyForQuery.bind(this)), e.on("notice", this._handleNotice.bind(this)), e.on("rowDescription", this._handleRowDescription.bind(this)), e.on("dataRow", this._handleDataRow.bind(this)), e.on("portalSuspended", this._handlePortalSuspended.bind(
        this
      )), e.on("emptyQuery", this._handleEmptyQuery.bind(this)), e.on("commandComplete", this._handleCommandComplete.bind(this)), e.on("parseComplete", this._handleParseComplete.bind(this)), e.on("copyInResponse", this._handleCopyInResponse.bind(this)), e.on("copyData", this._handleCopyData.bind(this)), e.on("notification", this._handleNotification.bind(this));
    }
    _checkPgPass(e) {
      let t = this.connection;
      typeof this.password == "function" ? this._Promise.resolve().then(() => this.password()).then((n) => {
        if (n !== void 0) {
          if (typeof n != "string") {
            t.emit("error", new TypeError(
              "Password must be a string"
            ));
            return;
          }
          this.connectionParameters.password = this.password = n;
        } else this.connectionParameters.password = this.password = null;
        e();
      }).catch((n) => {
        t.emit("error", n);
      }) : this.password !== null ? e() : vl(
        this.connectionParameters,
        (n) => {
          n !== void 0 && (this.connectionParameters.password = this.password = n), e();
        }
      );
    }
    _handleAuthCleartextPassword(e) {
      this._checkPgPass(() => {
        this.connection.password(this.password);
      });
    }
    _handleAuthMD5Password(e) {
      this._checkPgPass(
        () => {
          let t = xl.postgresMd5PasswordHash(this.user, this.password, e.salt);
          this.connection.password(t);
        }
      );
    }
    _handleAuthSASL(e) {
      this._checkPgPass(() => {
        this.saslSession = Cn.startSession(e.mechanisms), this.connection.sendSASLInitialResponseMessage(
          this.saslSession.mechanism,
          this.saslSession.response
        );
      });
    }
    _handleAuthSASLContinue(e) {
      Cn.continueSession(
        this.saslSession,
        this.password,
        e.data
      ), this.connection.sendSCRAMClientFinalMessage(this.saslSession.response);
    }
    _handleAuthSASLFinal(e) {
      Cn.finalizeSession(this.saslSession, e.data), this.saslSession = null;
    }
    _handleBackendKeyData(e) {
      this.processID = e.processID, this.secretKey = e.secretKey;
    }
    _handleReadyForQuery(e) {
      this._connecting && (this._connecting = false, this._connected = true, clearTimeout(this.connectionTimeoutHandle), this._connectionCallback && (this._connectionCallback(null, this), this._connectionCallback = null), this.emit("connect"));
      let { activeQuery: t } = this;
      this.activeQuery = null, this.readyForQuery = true, t && t.handleReadyForQuery(this.connection), this._pulseQueryQueue();
    }
    _handleErrorWhileConnecting(e) {
      if (!this._connectionError) {
        if (this._connectionError = true, clearTimeout(this.connectionTimeoutHandle), this._connectionCallback) return this._connectionCallback(e);
        this.emit("error", e);
      }
    }
    _handleErrorEvent(e) {
      if (this._connecting) return this._handleErrorWhileConnecting(e);
      this._queryable = false, this._errorAllQueries(e), this.emit("error", e);
    }
    _handleErrorMessage(e) {
      if (this._connecting) return this._handleErrorWhileConnecting(e);
      let t = this.activeQuery;
      if (!t) {
        this._handleErrorEvent(e);
        return;
      }
      this.activeQuery = null, t.handleError(
        e,
        this.connection
      );
    }
    _handleRowDescription(e) {
      this.activeQuery.handleRowDescription(e);
    }
    _handleDataRow(e) {
      this.activeQuery.handleDataRow(e);
    }
    _handlePortalSuspended(e) {
      this.activeQuery.handlePortalSuspended(this.connection);
    }
    _handleEmptyQuery(e) {
      this.activeQuery.handleEmptyQuery(this.connection);
    }
    _handleCommandComplete(e) {
      this.activeQuery.handleCommandComplete(e, this.connection);
    }
    _handleParseComplete(e) {
      this.activeQuery.name && (this.connection.parsedStatements[this.activeQuery.name] = this.activeQuery.text);
    }
    _handleCopyInResponse(e) {
      this.activeQuery.handleCopyInResponse(this.connection);
    }
    _handleCopyData(e) {
      this.activeQuery.handleCopyData(
        e,
        this.connection
      );
    }
    _handleNotification(e) {
      this.emit("notification", e);
    }
    _handleNotice(e) {
      this.emit("notice", e);
    }
    getStartupConf() {
      var e = this.connectionParameters, t = { user: e.user, database: e.database }, n = e.application_name || e.fallback_application_name;
      return n && (t.application_name = n), e.replication && (t.replication = "" + e.replication), e.statement_timeout && (t.statement_timeout = String(parseInt(e.statement_timeout, 10))), e.lock_timeout && (t.lock_timeout = String(parseInt(e.lock_timeout, 10))), e.idle_in_transaction_session_timeout && (t.idle_in_transaction_session_timeout = String(parseInt(e.idle_in_transaction_session_timeout, 10))), e.options && (t.options = e.options), t;
    }
    cancel(e, t) {
      if (e.activeQuery === t) {
        var n = this.connection;
        this.host && this.host.indexOf("/") === 0 ? n.connect(this.host + "/.s.PGSQL." + this.port) : n.connect(this.port, this.host), n.on("connect", function() {
          n.cancel(
            e.processID,
            e.secretKey
          );
        });
      } else e.queryQueue.indexOf(t) !== -1 && e.queryQueue.splice(e.queryQueue.indexOf(t), 1);
    }
    setTypeParser(e, t, n) {
      return this._types.setTypeParser(e, t, n);
    }
    getTypeParser(e, t) {
      return this._types.getTypeParser(e, t);
    }
    escapeIdentifier(e) {
      return '"' + e.replace(/"/g, '""') + '"';
    }
    escapeLiteral(e) {
      for (var t = false, n = "'", i = 0; i < e.length; i++) {
        var s = e[i];
        s === "'" ? n += s + s : s === "\\" ? (n += s + s, t = true) : n += s;
      }
      return n += "'", t === true && (n = " E" + n), n;
    }
    _pulseQueryQueue() {
      if (this.readyForQuery === true) if (this.activeQuery = this.queryQueue.shift(), this.activeQuery) {
        this.readyForQuery = false, this.hasExecuted = true;
        let e = this.activeQuery.submit(this.connection);
        e && y.nextTick(() => {
          this.activeQuery.handleError(e, this.connection), this.readyForQuery = true, this._pulseQueryQueue();
        });
      } else this.hasExecuted && (this.activeQuery = null, this.emit("drain"));
    }
    query(e, t, n) {
      var i, s, o, u, c;
      if (e == null) throw new TypeError(
        "Client was passed a null or undefined query"
      );
      return typeof e.submit == "function" ? (o = e.query_timeout || this.connectionParameters.query_timeout, s = i = e, typeof t == "function" && (i.callback = i.callback || t)) : (o = this.connectionParameters.query_timeout, i = new oo(e, t, n), i.callback || (s = new this._Promise((l, f) => {
        i.callback = (m, g) => m ? f(m) : l(g);
      }))), o && (c = i.callback, u = setTimeout(() => {
        var l = new Error("Query read timeout");
        y.nextTick(
          () => {
            i.handleError(l, this.connection);
          }
        ), c(l), i.callback = () => {
        };
        var f = this.queryQueue.indexOf(i);
        f > -1 && this.queryQueue.splice(f, 1), this._pulseQueryQueue();
      }, o), i.callback = (l, f) => {
        clearTimeout(u), c(l, f);
      }), this.binary && !i.binary && (i.binary = true), i._result && !i._result._types && (i._result._types = this._types), this._queryable ? this._ending ? (y.nextTick(() => {
        i.handleError(new Error("Client was closed and is not queryable"), this.connection);
      }), s) : (this.queryQueue.push(i), this._pulseQueryQueue(), s) : (y.nextTick(() => {
        i.handleError(new Error("Client has encountered a connection error and is not queryable"), this.connection);
      }), s);
    }
    ref() {
      this.connection.ref();
    }
    unref() {
      this.connection.unref();
    }
    end(e) {
      if (this._ending = true, !this.connection._connecting) if (e) e();
      else return this._Promise.resolve();
      if (this.activeQuery || !this._queryable ? this.connection.stream.destroy() : this.connection.end(), e) this.connection.once("end", e);
      else return new this._Promise((t) => {
        this.connection.once("end", t);
      });
    }
  };
  a(_n, "Client");
  var Ut = _n;
  Ut.Query = oo;
  ao.exports = Ut;
});
var ho = T((Kp, fo) => {
  "use strict";
  h();
  var _l = ve().EventEmitter, co = a(function() {
  }, "NOOP"), lo = a((r, e) => {
    let t = r.findIndex(e);
    return t === -1 ? void 0 : r.splice(t, 1)[0];
  }, "removeWhere"), Pn = class Pn {
    constructor(e, t, n) {
      this.client = e, this.idleListener = t, this.timeoutId = n;
    }
  };
  a(Pn, "IdleItem");
  var Tn = Pn, Rn = class Rn {
    constructor(e) {
      this.callback = e;
    }
  };
  a(Rn, "PendingItem");
  var qe = Rn;
  function Tl() {
    throw new Error("Release called on client which has already been released to the pool.");
  }
  a(Tl, "throwOnDoubleRelease");
  function Dt(r, e) {
    if (e)
      return { callback: e, result: void 0 };
    let t, n, i = a(function(o, u) {
      o ? t(o) : n(u);
    }, "cb"), s = new r(function(o, u) {
      n = o, t = u;
    }).catch((o) => {
      throw Error.captureStackTrace(o), o;
    });
    return { callback: i, result: s };
  }
  a(Dt, "promisify");
  function Il(r, e) {
    return a(function t(n) {
      n.client = e, e.removeListener("error", t), e.on("error", () => {
        r.log(
          "additional client error after disconnection due to error",
          n
        );
      }), r._remove(e), r.emit("error", n, e);
    }, "idleListener");
  }
  a(Il, "makeIdleListener");
  var Ln = class Ln extends _l {
    constructor(e, t) {
      super(), this.options = Object.assign({}, e), e != null && "password" in e && Object.defineProperty(this.options, "password", {
        configurable: true,
        enumerable: false,
        writable: true,
        value: e.password
      }), e != null && e.ssl && e.ssl.key && Object.defineProperty(this.options.ssl, "key", { enumerable: false }), this.options.max = this.options.max || this.options.poolSize || 10, this.options.min = this.options.min || 0, this.options.maxUses = this.options.maxUses || 1 / 0, this.options.allowExitOnIdle = this.options.allowExitOnIdle || false, this.options.maxLifetimeSeconds = this.options.maxLifetimeSeconds || 0, this.log = this.options.log || function() {
      }, this.Client = this.options.Client || t || ot().Client, this.Promise = this.options.Promise || b.Promise, typeof this.options.idleTimeoutMillis > "u" && (this.options.idleTimeoutMillis = 1e4), this._clients = [], this._idle = [], this._expired = /* @__PURE__ */ new WeakSet(), this._pendingQueue = [], this._endCallback = void 0, this.ending = false, this.ended = false;
    }
    _isFull() {
      return this._clients.length >= this.options.max;
    }
    _isAboveMin() {
      return this._clients.length > this.options.min;
    }
    _pulseQueue() {
      if (this.log("pulse queue"), this.ended) {
        this.log("pulse queue ended");
        return;
      }
      if (this.ending) {
        this.log("pulse queue on ending"), this._idle.length && this._idle.slice().map((t) => {
          this._remove(t.client);
        }), this._clients.length || (this.ended = true, this._endCallback());
        return;
      }
      if (!this._pendingQueue.length) {
        this.log("no queued requests");
        return;
      }
      if (!this._idle.length && this._isFull()) return;
      let e = this._pendingQueue.shift();
      if (this._idle.length) {
        let t = this._idle.pop();
        clearTimeout(
          t.timeoutId
        );
        let n = t.client;
        n.ref && n.ref();
        let i = t.idleListener;
        return this._acquireClient(n, e, i, false);
      }
      if (!this._isFull()) return this.newClient(e);
      throw new Error("unexpected condition");
    }
    _remove(e) {
      let t = lo(
        this._idle,
        (n) => n.client === e
      );
      t !== void 0 && clearTimeout(t.timeoutId), this._clients = this._clients.filter(
        (n) => n !== e
      ), e.end(), this.emit("remove", e);
    }
    connect(e) {
      if (this.ending) {
        let i = new Error("Cannot use a pool after calling end on the pool");
        return e ? e(i) : this.Promise.reject(i);
      }
      let t = Dt(this.Promise, e), n = t.result;
      if (this._isFull() || this._idle.length) {
        if (this._idle.length && y.nextTick(() => this._pulseQueue()), !this.options.connectionTimeoutMillis) return this._pendingQueue.push(new qe(t.callback)), n;
        let i = a((u, c, l) => {
          clearTimeout(o), t.callback(u, c, l);
        }, "queueCallback"), s = new qe(i), o = setTimeout(() => {
          lo(
            this._pendingQueue,
            (u) => u.callback === i
          ), s.timedOut = true, t.callback(new Error("timeout exceeded when trying to connect"));
        }, this.options.connectionTimeoutMillis);
        return o.unref && o.unref(), this._pendingQueue.push(s), n;
      }
      return this.newClient(new qe(t.callback)), n;
    }
    newClient(e) {
      let t = new this.Client(this.options);
      this._clients.push(
        t
      );
      let n = Il(this, t);
      this.log("checking client timeout");
      let i, s = false;
      this.options.connectionTimeoutMillis && (i = setTimeout(() => {
        this.log("ending client due to timeout"), s = true, t.connection ? t.connection.stream.destroy() : t.end();
      }, this.options.connectionTimeoutMillis)), this.log("connecting new client"), t.connect((o) => {
        if (i && clearTimeout(i), t.on("error", n), o) this.log("client failed to connect", o), this._clients = this._clients.filter((u) => u !== t), s && (o = new Error("Connection terminated due to connection timeout", { cause: o })), this._pulseQueue(), e.timedOut || e.callback(o, void 0, co);
        else {
          if (this.log("new client connected"), this.options.maxLifetimeSeconds !== 0) {
            let u = setTimeout(() => {
              this.log("ending client due to expired lifetime"), this._expired.add(t), this._idle.findIndex((l) => l.client === t) !== -1 && this._acquireClient(
                t,
                new qe((l, f, m) => m()),
                n,
                false
              );
            }, this.options.maxLifetimeSeconds * 1e3);
            u.unref(), t.once("end", () => clearTimeout(u));
          }
          return this._acquireClient(t, e, n, true);
        }
      });
    }
    _acquireClient(e, t, n, i) {
      i && this.emit("connect", e), this.emit("acquire", e), e.release = this._releaseOnce(e, n), e.removeListener("error", n), t.timedOut ? i && this.options.verify ? this.options.verify(e, e.release) : e.release() : i && this.options.verify ? this.options.verify(e, (s) => {
        if (s) return e.release(s), t.callback(s, void 0, co);
        t.callback(void 0, e, e.release);
      }) : t.callback(void 0, e, e.release);
    }
    _releaseOnce(e, t) {
      let n = false;
      return (i) => {
        n && Tl(), n = true, this._release(e, t, i);
      };
    }
    _release(e, t, n) {
      if (e.on("error", t), e._poolUseCount = (e._poolUseCount || 0) + 1, this.emit("release", n, e), n || this.ending || !e._queryable || e._ending || e._poolUseCount >= this.options.maxUses) {
        e._poolUseCount >= this.options.maxUses && this.log("remove expended client"), this._remove(e), this._pulseQueue();
        return;
      }
      if (this._expired.has(e)) {
        this.log("remove expired client"), this._expired.delete(e), this._remove(e), this._pulseQueue();
        return;
      }
      let s;
      this.options.idleTimeoutMillis && this._isAboveMin() && (s = setTimeout(() => {
        this.log("remove idle client"), this._remove(e);
      }, this.options.idleTimeoutMillis), this.options.allowExitOnIdle && s.unref()), this.options.allowExitOnIdle && e.unref(), this._idle.push(new Tn(
        e,
        t,
        s
      )), this._pulseQueue();
    }
    query(e, t, n) {
      if (typeof e == "function") {
        let s = Dt(this.Promise, e);
        return x(function() {
          return s.callback(new Error("Passing a function as the first parameter to pool.query is not supported"));
        }), s.result;
      }
      typeof t == "function" && (n = t, t = void 0);
      let i = Dt(this.Promise, n);
      return n = i.callback, this.connect((s, o) => {
        if (s) return n(s);
        let u = false, c = a((l) => {
          u || (u = true, o.release(l), n(l));
        }, "onError");
        o.once("error", c), this.log("dispatching query");
        try {
          o.query(e, t, (l, f) => {
            if (this.log("query dispatched"), o.removeListener(
              "error",
              c
            ), !u) return u = true, o.release(l), l ? n(l) : n(void 0, f);
          });
        } catch (l) {
          return o.release(l), n(l);
        }
      }), i.result;
    }
    end(e) {
      if (this.log("ending"), this.ending) {
        let n = new Error("Called end on pool more than once");
        return e ? e(n) : this.Promise.reject(n);
      }
      this.ending = true;
      let t = Dt(this.Promise, e);
      return this._endCallback = t.callback, this._pulseQueue(), t.result;
    }
    get waitingCount() {
      return this._pendingQueue.length;
    }
    get idleCount() {
      return this._idle.length;
    }
    get expiredCount() {
      return this._clients.reduce((e, t) => e + (this._expired.has(t) ? 1 : 0), 0);
    }
    get totalCount() {
      return this._clients.length;
    }
  };
  a(Ln, "Pool");
  var In = Ln;
  fo.exports = In;
});
var po = {};
se(po, { default: () => Pl });
var Pl;
var yo = K(() => {
  "use strict";
  h();
  Pl = {};
});
var mo = T((Zp, Rl) => {
  Rl.exports = { name: "pg", version: "8.8.0", description: "PostgreSQL client - pure javascript & libpq with the same API", keywords: [
    "database",
    "libpq",
    "pg",
    "postgre",
    "postgres",
    "postgresql",
    "rdbms"
  ], homepage: "https://github.com/brianc/node-postgres", repository: { type: "git", url: "git://github.com/brianc/node-postgres.git", directory: "packages/pg" }, author: "Brian Carlson <brian.m.carlson@gmail.com>", main: "./lib", dependencies: { "buffer-writer": "2.0.0", "packet-reader": "1.0.0", "pg-connection-string": "^2.5.0", "pg-pool": "^3.5.2", "pg-protocol": "^1.5.0", "pg-types": "^2.1.0", pgpass: "1.x" }, devDependencies: {
    async: "2.6.4",
    bluebird: "3.5.2",
    co: "4.6.0",
    "pg-copy-streams": "0.3.0"
  }, peerDependencies: { "pg-native": ">=3.0.1" }, peerDependenciesMeta: { "pg-native": { optional: true } }, scripts: { test: "make test-all" }, files: ["lib", "SPONSORS.md"], license: "MIT", engines: { node: ">= 8.0.0" }, gitHead: "c99fb2c127ddf8d712500db2c7b9a5491a178655" };
});
var bo = T((Jp, wo) => {
  "use strict";
  h();
  var go = ve().EventEmitter, Ll = (it(), O(nt)), Bn = rt(), Ne = wo.exports = function(r, e, t) {
    go.call(this), r = Bn.normalizeQueryConfig(r, e, t), this.text = r.text, this.values = r.values, this.name = r.name, this.callback = r.callback, this.state = "new", this._arrayMode = r.rowMode === "array", this._emitRowEvents = false, this.on("newListener", function(n) {
      n === "row" && (this._emitRowEvents = true);
    }.bind(this));
  };
  Ll.inherits(Ne, go);
  var Bl = { sqlState: "code", statementPosition: "position", messagePrimary: "message", context: "where", schemaName: "schema", tableName: "table", columnName: "column", dataTypeName: "dataType", constraintName: "constraint", sourceFile: "file", sourceLine: "line", sourceFunction: "routine" };
  Ne.prototype.handleError = function(r) {
    var e = this.native.pq.resultErrorFields();
    if (e) for (var t in e) {
      var n = Bl[t] || t;
      r[n] = e[t];
    }
    this.callback ? this.callback(r) : this.emit("error", r), this.state = "error";
  };
  Ne.prototype.then = function(r, e) {
    return this._getPromise().then(
      r,
      e
    );
  };
  Ne.prototype.catch = function(r) {
    return this._getPromise().catch(r);
  };
  Ne.prototype._getPromise = function() {
    return this._promise ? this._promise : (this._promise = new Promise(function(r, e) {
      this._once("end", r), this._once("error", e);
    }.bind(this)), this._promise);
  };
  Ne.prototype.submit = function(r) {
    this.state = "running";
    var e = this;
    this.native = r.native, r.native.arrayMode = this._arrayMode;
    var t = a(function(s, o, u) {
      if (r.native.arrayMode = false, x(function() {
        e.emit("_done");
      }), s) return e.handleError(s);
      e._emitRowEvents && (u.length > 1 ? o.forEach(
        (c, l) => {
          c.forEach((f) => {
            e.emit("row", f, u[l]);
          });
        }
      ) : o.forEach(function(c) {
        e.emit("row", c, u);
      })), e.state = "end", e.emit("end", u), e.callback && e.callback(null, u);
    }, "after");
    if (y.domain && (t = y.domain.bind(t)), this.name) {
      this.name.length > 63 && (console.error("Warning! Postgres only supports 63 characters for query names."), console.error("You supplied %s (%s)", this.name, this.name.length), console.error("This can cause conflicts and silent errors executing queries"));
      var n = (this.values || []).map(Bn.prepareValue);
      if (r.namedQueries[this.name]) {
        if (this.text && r.namedQueries[this.name] !== this.text) {
          let s = new Error(`Prepared statements must be unique - '${this.name}' was used for a different statement`);
          return t(s);
        }
        return r.native.execute(this.name, n, t);
      }
      return r.native.prepare(this.name, this.text, n.length, function(s) {
        return s ? t(s) : (r.namedQueries[e.name] = e.text, e.native.execute(e.name, n, t));
      });
    } else if (this.values) {
      if (!Array.isArray(
        this.values
      )) {
        let s = new Error("Query values must be an array");
        return t(s);
      }
      var i = this.values.map(Bn.prepareValue);
      r.native.query(this.text, i, t);
    } else r.native.query(this.text, t);
  };
});
var Eo = T((rd, So) => {
  "use strict";
  h();
  var Fl = (yo(), O(po)), Ml = _t(), td = mo(), xo = ve().EventEmitter, kl = (it(), O(nt)), Ol = Lt(), vo = bo(), Y = So.exports = function(r) {
    xo.call(this), r = r || {}, this._Promise = r.Promise || b.Promise, this._types = new Ml(r.types), this.native = new Fl({ types: this._types }), this._queryQueue = [], this._ending = false, this._connecting = false, this._connected = false, this._queryable = true;
    var e = this.connectionParameters = new Ol(r);
    this.user = e.user, Object.defineProperty(this, "password", { configurable: true, enumerable: false, writable: true, value: e.password }), this.database = e.database, this.host = e.host, this.port = e.port, this.namedQueries = {};
  };
  Y.Query = vo;
  kl.inherits(Y, xo);
  Y.prototype._errorAllQueries = function(r) {
    let e = a((t) => {
      y.nextTick(() => {
        t.native = this.native, t.handleError(r);
      });
    }, "enqueueError");
    this._hasActiveQuery() && (e(this._activeQuery), this._activeQuery = null), this._queryQueue.forEach(e), this._queryQueue.length = 0;
  };
  Y.prototype._connect = function(r) {
    var e = this;
    if (this._connecting) {
      y.nextTick(() => r(new Error("Client has already been connected. You cannot reuse a client.")));
      return;
    }
    this._connecting = true, this.connectionParameters.getLibpqConnectionString(function(t, n) {
      if (t) return r(t);
      e.native.connect(n, function(i) {
        if (i) return e.native.end(), r(i);
        e._connected = true, e.native.on("error", function(s) {
          e._queryable = false, e._errorAllQueries(s), e.emit("error", s);
        }), e.native.on("notification", function(s) {
          e.emit("notification", { channel: s.relname, payload: s.extra });
        }), e.emit("connect"), e._pulseQueryQueue(true), r();
      });
    });
  };
  Y.prototype.connect = function(r) {
    if (r) {
      this._connect(r);
      return;
    }
    return new this._Promise((e, t) => {
      this._connect((n) => {
        n ? t(n) : e();
      });
    });
  };
  Y.prototype.query = function(r, e, t) {
    var n, i, s, o, u;
    if (r == null) throw new TypeError("Client was passed a null or undefined query");
    if (typeof r.submit == "function") s = r.query_timeout || this.connectionParameters.query_timeout, i = n = r, typeof e == "function" && (r.callback = e);
    else if (s = this.connectionParameters.query_timeout, n = new vo(r, e, t), !n.callback) {
      let c, l;
      i = new this._Promise((f, m) => {
        c = f, l = m;
      }), n.callback = (f, m) => f ? l(f) : c(m);
    }
    return s && (u = n.callback, o = setTimeout(() => {
      var c = new Error(
        "Query read timeout"
      );
      y.nextTick(() => {
        n.handleError(c, this.connection);
      }), u(c), n.callback = () => {
      };
      var l = this._queryQueue.indexOf(n);
      l > -1 && this._queryQueue.splice(l, 1), this._pulseQueryQueue();
    }, s), n.callback = (c, l) => {
      clearTimeout(o), u(c, l);
    }), this._queryable ? this._ending ? (n.native = this.native, y.nextTick(() => {
      n.handleError(
        new Error("Client was closed and is not queryable")
      );
    }), i) : (this._queryQueue.push(n), this._pulseQueryQueue(), i) : (n.native = this.native, y.nextTick(() => {
      n.handleError(new Error("Client has encountered a connection error and is not queryable"));
    }), i);
  };
  Y.prototype.end = function(r) {
    var e = this;
    this._ending = true, this._connected || this.once("connect", this.end.bind(this, r));
    var t;
    return r || (t = new this._Promise(function(n, i) {
      r = a((s) => s ? i(s) : n(), "cb");
    })), this.native.end(function() {
      e._errorAllQueries(new Error("Connection terminated")), y.nextTick(() => {
        e.emit("end"), r && r();
      });
    }), t;
  };
  Y.prototype._hasActiveQuery = function() {
    return this._activeQuery && this._activeQuery.state !== "error" && this._activeQuery.state !== "end";
  };
  Y.prototype._pulseQueryQueue = function(r) {
    if (this._connected && !this._hasActiveQuery()) {
      var e = this._queryQueue.shift();
      if (!e) {
        r || this.emit("drain");
        return;
      }
      this._activeQuery = e, e.submit(this);
      var t = this;
      e.once("_done", function() {
        t._pulseQueryQueue();
      });
    }
  };
  Y.prototype.cancel = function(r) {
    this._activeQuery === r ? this.native.cancel(function() {
    }) : this._queryQueue.indexOf(r) !== -1 && this._queryQueue.splice(this._queryQueue.indexOf(r), 1);
  };
  Y.prototype.ref = function() {
  };
  Y.prototype.unref = function() {
  };
  Y.prototype.setTypeParser = function(r, e, t) {
    return this._types.setTypeParser(
      r,
      e,
      t
    );
  };
  Y.prototype.getTypeParser = function(r, e) {
    return this._types.getTypeParser(r, e);
  };
});
var Fn = T((sd, Ao) => {
  "use strict";
  h();
  Ao.exports = Eo();
});
var ot = T((ad, at) => {
  "use strict";
  h();
  var Ul = uo(), Dl = tt(), Ql = An(), ql = ho(), { DatabaseError: Nl } = vn(), Wl = a(
    (r) => {
      var e;
      return e = class extends ql {
        constructor(n) {
          super(n, r);
        }
      }, a(e, "BoundPool"), e;
    },
    "poolFactory"
  ), Mn = a(
    function(r) {
      this.defaults = Dl, this.Client = r, this.Query = this.Client.Query, this.Pool = Wl(this.Client), this._pools = [], this.Connection = Ql, this.types = Je(), this.DatabaseError = Nl;
    },
    "PG"
  );
  typeof y.env.NODE_PG_FORCE_NATIVE < "u" ? at.exports = new Mn(Fn()) : (at.exports = new Mn(Ul), Object.defineProperty(at.exports, "native", {
    configurable: true,
    enumerable: false,
    get() {
      var r = null;
      try {
        r = new Mn(Fn());
      } catch (e) {
        if (e.code !== "MODULE_NOT_FOUND") throw e;
      }
      return Object.defineProperty(at.exports, "native", { value: r }), r;
    }
  }));
});
h();
h();
h();
var da = Object.defineProperty;
var ya = Object.defineProperties;
var ma = Object.getOwnPropertyDescriptors;
var oi = Object.getOwnPropertySymbols;
var ga = Object.prototype.hasOwnProperty;
var wa = Object.prototype.propertyIsEnumerable;
var ai = a(
  (r, e, t) => e in r ? da(r, e, { enumerable: true, configurable: true, writable: true, value: t }) : r[e] = t,
  "__defNormalProp"
);
var ba = a((r, e) => {
  for (var t in e || (e = {})) ga.call(e, t) && ai(r, t, e[t]);
  if (oi) for (var t of oi(e)) wa.call(e, t) && ai(r, t, e[t]);
  return r;
}, "__spreadValues");
var xa = a((r, e) => ya(r, ma(e)), "__spreadProps");
var va = 1008e3;
var ui = new Uint8Array(
  new Uint16Array([258]).buffer
)[0] === 2;
var Sa = new TextDecoder();
var Yt = new TextEncoder();
var pt = Yt.encode("0123456789abcdef");
var dt = Yt.encode("0123456789ABCDEF");
var Ea = Yt.encode("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/");
var ci = Ea.slice();
ci[62] = 45;
ci[63] = 95;
var He;
var yt;
function Aa(r, { alphabet: e, scratchArr: t } = {}) {
  if (!He) if (He = new Uint16Array(256), yt = new Uint16Array(256), ui) for (let S = 0; S < 256; S++) He[S] = pt[S & 15] << 8 | pt[S >>> 4], yt[S] = dt[S & 15] << 8 | dt[S >>> 4];
  else for (let S = 0; S < 256; S++) He[S] = pt[S & 15] | pt[S >>> 4] << 8, yt[S] = dt[S & 15] | dt[S >>> 4] << 8;
  r.byteOffset % 4 !== 0 && (r = new Uint8Array(r));
  let n = r.length, i = n >>> 1, s = n >>> 2, o = t || new Uint16Array(n), u = new Uint32Array(
    r.buffer,
    r.byteOffset,
    s
  ), c = new Uint32Array(o.buffer, o.byteOffset, i), l = e === "upper" ? yt : He, f = 0, m = 0, g;
  if (ui)
    for (; f < s; ) g = u[f++], c[m++] = l[g >>> 8 & 255] << 16 | l[g & 255], c[m++] = l[g >>> 24] << 16 | l[g >>> 16 & 255];
  else for (; f < s; )
    g = u[f++], c[m++] = l[g >>> 24] << 16 | l[g >>> 16 & 255], c[m++] = l[g >>> 8 & 255] << 16 | l[g & 255];
  for (f <<= 2; f < n; ) o[f] = l[r[f++]];
  return Sa.decode(o.subarray(0, n));
}
a(Aa, "_toHex");
function Ca(r, e = {}) {
  let t = "", n = r.length, i = va >>> 1, s = Math.ceil(n / i), o = new Uint16Array(s > 1 ? i : n), u = xa(ba({}, e), { scratchArr: o });
  for (let c = 0; c < s; c++) {
    let l = c * i, f = l + i;
    t += Aa(r.subarray(l, f), u);
  }
  return t;
}
a(Ca, "_toHexChunked");
function li(r, e = {}) {
  return e.alphabet !== "upper" && typeof r.toHex == "function" ? r.toHex() : Ca(r, e);
}
a(li, "toHex");
h();
h();
var Zt = class Zt2 {
  constructor(e, t, n) {
    E(this, "execute", e);
    E(this, "queryData", t);
    E(this, "opts", n);
  }
  then(e, t) {
    return this.execute(this.queryData, this.opts).then(e, t);
  }
  catch(e) {
    return this.execute(
      this.queryData,
      this.opts
    ).catch(e);
  }
  finally(e) {
    return this.execute(this.queryData, this.opts).finally(e);
  }
};
a(Zt, "NeonQueryPromise");
var xe = Zt;
var mt = class mt2 {
  constructor(e, t) {
    E(this, "strings", e);
    E(this, "values", t);
  }
  toParameterizedQuery(e = {
    query: "",
    params: []
  }) {
    let { strings: t, values: n } = this;
    for (let i = 0, s = t.length; i < s; i++) if (e.query += t[i], i < n.length) {
      let o = n[i];
      if (o instanceof $e) e.query += o.sql;
      else if (o instanceof xe) if (o.queryData instanceof mt2) o.queryData.toParameterizedQuery(e);
      else {
        if (o.queryData.params?.length) throw new Error("This query is not composable");
        e.query += o.queryData.query;
      }
      else {
        let { params: u } = e;
        u.push(o), e.query += "$" + u.length, (o instanceof d || ArrayBuffer.isView(o)) && (e.query += "::bytea");
      }
    }
    return e;
  }
};
a(mt, "SqlTemplate");
var je = mt;
var Jt = class Jt2 {
  constructor(e) {
    E(this, "sql", e);
  }
};
a(Jt, "UnsafeRawSql");
var $e = Jt;
h();
function gt() {
  typeof window < "u" && typeof document < "u" && typeof console < "u" && typeof console.warn == "function" && console.warn(`          
        ************************************************************
        *                                                          *
        *  WARNING: Running SQL directly from the browser can have *
        *  security implications. Even if your database is         *
        *  protected by Row-Level Security (RLS), use it at your   *
        *  own risk. This approach is great for fast prototyping,  *
        *  but ensure proper safeguards are in place to prevent    *
        *  misuse or execution of expensive SQL queries by your    *
        *  end users.                                              *
        *                                                          *
        *  If you've assessed the risks, suppress this message     *
        *  using the disableWarningInBrowsers configuration        *
        *  parameter.                                              *
        *                                                          *
        ************************************************************`);
}
a(gt, "warnIfBrowser");
h();
h();
var wt = class wt2 extends Error {
  constructor(t) {
    super(t);
    E(this, "name", "NeonDbError");
    E(this, "severity");
    E(this, "code");
    E(this, "detail");
    E(this, "hint");
    E(this, "position");
    E(this, "internalPosition");
    E(
      this,
      "internalQuery"
    );
    E(this, "where");
    E(this, "schema");
    E(this, "table");
    E(this, "column");
    E(this, "dataType");
    E(this, "constraint");
    E(this, "file");
    E(this, "line");
    E(this, "routine");
    E(this, "sourceError");
    "captureStackTrace" in Error && typeof Error.captureStackTrace == "function" && Error.captureStackTrace(this, wt2);
  }
};
a(
  wt,
  "NeonDbError"
);
var N = wt;
var fi = ["severity", "code", "detail", "hint", "position", "internalPosition", "internalQuery", "where", "schema", "table", "column", "dataType", "constraint", "file", "line", "routine"];
function hi(r, e) {
  let t, n;
  try {
    t = new URL(r).protocol, n = new URL("http:" + r.slice(t.length));
  } catch {
    throw new N(
      `Database connection string provided to neon() is not a valid URL (connection string: ${r})`
    );
  }
  let {
    username: i,
    hostname: s,
    pathname: o
  } = n;
  if (t !== "postgres:" && t !== "postgresql:" || e && (!i || !s || s === "-" || !o || o === "/")) throw new N(
    "Wrong URL scheme or missing user, host or database in connection parameters"
  );
  return n;
}
a(hi, "URLFromPgConnectionString");
function _a(r) {
  return "postgresql:" + r.href.slice(r.protocol.length);
}
a(_a, "pgConnectionStringFromURL");
var Ta = ["connectionString", "user", "username", "password", "host", "hostname", "port", "database"];
var Ia = { database: "pathname", user: "username", host: "hostname" };
function pi(...r) {
  let e = {};
  for (let t of r) e = t.connectionString !== void 0 ? t : { ...e, ...t };
  return e;
}
a(pi, "mergeConnectionParams");
async function di(r = "postgresql://-", e = {}, t = {}) {
  if (e.connectionString !== void 0 && (r = e.connectionString), typeof r == "function" && (r = await r()), typeof r != "string") throw new N("Connection string must be a string or a function resolving to one");
  if (e.user !== void 0 && e.username !== void 0) throw new N("Please specify one only of user and username");
  if (e.host !== void 0 && e.hostname !== void 0) throw new N("Please specify one only of host and hostname");
  let n = hi(r, false);
  await Promise.all(Ta.map(async (u) => {
    if (u === "connectionString") return;
    let c = e[u];
    if (typeof c == "function" && (c = await c()), c === void 0) return;
    if (typeof c != "string" && !(u === "port" && typeof c == "number")) {
      let f = u === "port" ? " or a number" : "";
      throw new N(`Connection parameter "${u}" must be a string${f} or a function resolving to one`);
    }
    let l = Ia[u] ?? u;
    n[l] = c;
  }));
  let { searchParams: i } = n;
  for (let u in t) i.has(u) || i.append(u, t[u]);
  let s = _a(n), o = hi(s, true);
  return { resolvedConnectionString: s, resolvedURL: o };
}
a(di, "resolveConnectionParams");
Ge();
h();
var vt = "pkg:npm/%40neondatabase/serverless@1.2.2";
var ps = we(_t());
var ds = we(rt());
var cs = "transaction() expects an array of queries, or a function returning an array of queries";
function Wu(r) {
  return r instanceof d ? "\\x" + li(r) : r;
}
a(Wu, "encodeBuffersAsBytea");
function ls(r) {
  return typeof r != "string" ? r : String.prototype.toWellFormed ? r.toWellFormed() : r.replace(
    /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF]|[\uDC00-\uDFFF]/g,
    (e) => e.length === 2 ? e : "\uFFFD"
  );
}
a(ls, "stringToWellFormed");
function fs(r) {
  let { query: e, params: t } = r instanceof je ? r.toParameterizedQuery() : r;
  return { query: ls(e), params: t.map((n) => Wu(ls((0, ds.prepareValue)(n)))) };
}
a(
  fs,
  "prepareQuery"
);
function ys(r, e = {}) {
  typeof r != "string" && (e = r ?? {}, r = void 0);
  let {
    arrayMode: t,
    fullResults: n,
    fetchOptions: i,
    isolationLevel: s,
    readOnly: o,
    deferrable: u,
    authToken: c,
    disableWarningInBrowsers: l
  } = e;
  function f(g, ...w) {
    if (!(Array.isArray(g) && Array.isArray(g.raw) && Array.isArray(w))) throw new Error('This function can now be called only as a tagged-template function: sql`SELECT ${value}`, not sql("SELECT $1", [value], options). For a conventional function call with value placeholders ($1, $2, etc.), use sql.query("SELECT $1", [value], options).');
    return new xe(m, new je(g, w));
  }
  a(f, "templateFn"), f.query = (g, w, S) => new xe(
    m,
    { query: g, params: w ?? [] },
    S
  ), f.unsafe = (g) => new $e(g), f.transaction = async (g, w) => {
    if (typeof g == "function" && (g = g(f)), !Array.isArray(g)) throw new Error(cs);
    g.forEach((Q) => {
      if (!(Q instanceof xe)) throw new Error(cs);
    });
    let S = g.map((Q) => Q.queryData), k = g.map((Q) => Q.opts ?? {});
    return m(S, k, w);
  };
  async function m(g, w, S) {
    let {
      fetchEndpoint: k,
      fetchFunction: Q
    } = de, he = Array.isArray(g) ? { queries: g.map((G) => fs(G)) } : fs(g), I = i ?? {}, C = t ?? false, re = n ?? false, ne = s, j = o, oe = u;
    S !== void 0 && (S.fetchOptions !== void 0 && (I = { ...I, ...S.fetchOptions }), S.arrayMode !== void 0 && (C = S.arrayMode), S.fullResults !== void 0 && (re = S.fullResults), S.isolationLevel !== void 0 && (ne = S.isolationLevel), S.readOnly !== void 0 && (j = S.readOnly), S.deferrable !== void 0 && (oe = S.deferrable)), w !== void 0 && !Array.isArray(
      w
    ) && w.fetchOptions !== void 0 && (I = { ...I, ...w.fetchOptions });
    let ae = c;
    !Array.isArray(w) && w?.authToken !== void 0 && (ae = w.authToken);
    let me2 = pi(e, S ?? {}, Array.isArray(w) || !w ? {} : w), { resolvedConnectionString: R, resolvedURL: $ } = await di(
      r,
      me2,
      { application_name: vt }
    ), Ee = typeof k == "function" ? k($.hostname, $.port, { jwtAuth: ae !== void 0 }) : k, ue = {
      "Neon-Connection-String": R,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "true"
    }, Te = await Hu(ae);
    Te && (ue.Authorization = `Bearer ${Te}`), Array.isArray(g) && (ne !== void 0 && (ue["Neon-Batch-Isolation-Level"] = ne), j !== void 0 && (ue["Neon-Batch-Read-Only"] = String(j)), oe !== void 0 && (ue["Neon-Batch-Deferrable"] = String(
      oe
    ))), l || de.disableWarningInBrowsers || gt();
    let ce;
    try {
      ce = await (Q ?? fetch)(Ee, { method: "POST", body: JSON.stringify(he), headers: ue, ...I });
    } catch (G) {
      let q = new N(`Error connecting to database: ${G}`);
      throw q.sourceError = G, q;
    }
    if (ce.ok) {
      let G = await ce.json();
      if (Array.isArray(g)) {
        let q = G.results;
        if (!Array.isArray(q)) throw new N(
          "Neon internal error: unexpected result format"
        );
        return q.map((ge, J) => {
          let ie = w[J] ?? {}, Qt = ie.arrayMode ?? C, Po = ie.fullResults ?? re;
          return hs(ge, { arrayMode: Qt, fullResults: Po, types: ie.types });
        });
      } else {
        let q = w ?? {}, ge = q.arrayMode ?? C, J = q.fullResults ?? re;
        return hs(G, { arrayMode: ge, fullResults: J, types: q.types });
      }
    } else {
      let { status: G } = ce;
      if (G === 400) {
        let q = await ce.json(), ge = new N(q.message);
        for (let J of fi) ge[J] = q[J] ?? void 0;
        throw ge;
      } else {
        let q = await ce.text();
        throw new N(`Server error (HTTP status ${G}): ${q}`);
      }
    }
  }
  return a(
    m,
    "execute"
  ), f;
}
a(ys, "neon");
function hs(r, { arrayMode: e, fullResults: t, types: n }) {
  let i = new ps.default(
    n
  ), s = r.fields.map((c) => c.name), o = r.fields.map((c) => i.getTypeParser(c.dataTypeID)), u = e === true ? r.rows.map((c) => c.map((l, f) => l === null ? null : o[f](l))) : r.rows.map((c) => Object.fromEntries(c.map((l, f) => [s[f], l === null ? null : o[f](l)])));
  return t ? (r.viaNeonFetch = true, r.rowAsArray = e, r.rows = u, r._parsers = o, r._types = i, r) : u;
}
a(hs, "processQueryResult");
async function Hu(r) {
  if (typeof r == "string") return r;
  if (typeof r == "function") try {
    return await Promise.resolve(r());
  } catch (e) {
    let t = new N("Error getting auth token.");
    throw e instanceof Error && (t = new N(`Error getting auth token: ${e.message}`)), t;
  }
}
a(Hu, "getAuthToken");
h();
h();
var _o = we(ot());
h();
var Co = we(ot());
var kn = class kn2 extends Co.Client {
  constructor(t) {
    let n = typeof t == "string" ? { connectionString: t } : {
      ...t,
      ...t && "password" in t ? { password: t.password } : {}
    };
    super({ fallback_application_name: vt, ...n });
    E(this, "config", t);
  }
  get neonConfig() {
    return this.connection.stream;
  }
  connect(t) {
    let { neonConfig: n } = this;
    n.forceDisablePgSSL && (this.ssl = this.connection.ssl = false), this.ssl && n.useSecureWebSocket && console.warn("SSL is enabled for both Postgres (e.g. ?sslmode=require in the connection string + forceDisablePgSSL = false) and the WebSocket tunnel (useSecureWebSocket = true). Double encryption will increase latency and CPU usage. It may be appropriate to disable SSL in the Postgres connection parameters or set forceDisablePgSSL = true.");
    let i = typeof this.config != "string" && this.config?.host !== void 0 || typeof this.config != "string" && this.config?.connectionString !== void 0 || y.env.PGHOST !== void 0, s = y.env.USER ?? y.env.USERNAME;
    if (!i && this.host === "localhost" && this.user === s && this.database === s && this.password === null) throw new Error(`No database host or connection string was set, and key parameters have default values (host: localhost, user: ${s}, db: ${s}, password: null). Is an environment variable missing? Alternatively, if you intended to connect with these parameters, please set the host to 'localhost' explicitly.`);
    let o = super.connect(
      t
    ), u = n.pipelineTLS && this.ssl, c = n.pipelineConnect === "password";
    if (!u && !n.pipelineConnect) return o;
    let l = this.connection;
    if (u && l.on("connect", () => l.stream.emit("data", "S")), c) {
      l.removeAllListeners("authenticationCleartextPassword"), l.removeAllListeners("readyForQuery"), l.once("readyForQuery", () => l.on("readyForQuery", this._handleReadyForQuery.bind(this)));
      let f = this.password, m = Promise.resolve(typeof f == "function" ? f() : f), g = this.ssl ? "sslconnect" : "connect";
      l.on(g, () => {
        this.neonConfig.disableWarningInBrowsers || gt(), m.then((w) => {
          this.password = w, this._handleAuthCleartextPassword(), this._handleReadyForQuery();
        }).catch(
          (w) => l.emit("error", w)
        );
      });
    }
    return o;
  }
  async _handleAuthSASLContinue(t) {
    if (typeof crypto > "u" || crypto.subtle === void 0 || crypto.subtle.importKey === void 0) throw new Error("Cannot use SASL auth when `crypto.subtle` is not defined");
    let n = crypto.subtle, i = this.saslSession, s = this.password, o = t.data;
    if (i.message !== "SASLInitialResponse" || typeof s != "string" || typeof o != "string") throw new Error("SASL: protocol error");
    let u = Object.fromEntries(o.split(",").map((J) => {
      if (!/^.=/.test(J)) throw new Error("SASL: Invalid attribute pair entry");
      let ie = J[0], Qt = J.substring(2);
      return [ie, Qt];
    })), c = u.r, l = u.s, f = u.i;
    if (!c || !/^[!-+--~]+$/.test(c))
      throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce missing/unprintable");
    if (!l || !/^(?:[a-zA-Z0-9+/]{4})*(?:[a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(l)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt missing/not base64");
    if (!f || !/^[1-9][0-9]*$/.test(f)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: missing/invalid iteration count");
    if (!c.startsWith(
      i.clientNonce
    )) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce does not start with client nonce");
    if (c.length === i.clientNonce.length) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce is too short");
    let m = parseInt(f, 10), g = d.from(l, "base64"), w = new TextEncoder(), S = w.encode(s), k = await n.importKey("raw", S, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), Q = new Uint8Array(await n.sign("HMAC", k, d.concat([g, d.from([0, 0, 0, 1])]))), he = Q;
    for (var I = 0; I < m - 1; I++) Q = new Uint8Array(await n.sign("HMAC", k, Q)), he = d.from(he.map((J, ie) => he[ie] ^ Q[ie]));
    let C = he, re = await n.importKey("raw", C, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), ne = new Uint8Array(await n.sign("HMAC", re, w.encode("Client Key"))), j = await n.digest("SHA-256", ne), oe = "n=*,r=" + i.clientNonce, ae = "r=" + c + ",s=" + l + ",i=" + m, me2 = "c=biws,r=" + c, R = oe + "," + ae + "," + me2, $ = await n.importKey("raw", j, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
    var Ee = new Uint8Array(await n.sign("HMAC", $, w.encode(R))), ue = d.from(ne.map((J, ie) => ne[ie] ^ Ee[ie])), Te = ue.toString("base64");
    let ce = await n.importKey("raw", C, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), G = await n.sign("HMAC", ce, w.encode("Server Key")), q = await n.importKey("raw", G, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
    var ge = d.from(await n.sign("HMAC", q, w.encode(R)));
    i.message = "SASLResponse", i.serverSignature = ge.toString("base64"), i.response = me2 + ",p=" + Te, this.connection.sendSCRAMClientFinalMessage(
      this.saslSession.response
    );
  }
};
a(kn, "NeonClient");
var ut = kn;
Ge();
var To = we(Lt());
var Hl = ["options", "application_name", "fallback_application_name", "replication", "statement_timeout", "lock_timeout", "idle_in_transaction_session_timeout", "query_timeout"];
var Un = class Un2 extends _o.Pool {
  constructor() {
    super(...arguments);
    E(this, "Client", ut);
    E(this, "hasFetchUnsupportedListeners", false);
    E(this, "addListener", this.on);
  }
  on(t, n) {
    return t !== "error" && (this.hasFetchUnsupportedListeners = true), super.on(t, n);
  }
  query(t, n, i) {
    if (!de.poolQueryViaFetch || this.hasFetchUnsupportedListeners || typeof t == "function") return super.query(
      t,
      n,
      i
    );
    let s;
    try {
      s = new To.default(this.options);
    } catch {
      return super.query(t, n, i);
    }
    if (Hl.some((c) => s[c]))
      return super.query(t, n, i);
    typeof n == "function" && (i = n, n = void 0);
    let o = a(async () => {
      let c = encodeURIComponent, l = encodeURI, f = `postgresql://${c(s.user)}@${c(s.host)}/${l(s.database)}`;
      return ys(f, { password: s.password ?? void 0, fullResults: true, arrayMode: t.rowMode === "array" }).query(typeof t == "string" ? t : t.text, n ?? t.values ?? [], { types: t.types ?? this.options?.types });
    }, "queryViaFetch"), u = new this.Promise((c) => c(o()));
    if (i) {
      u.then(
        (c) => i(void 0, c),
        (c) => i(c)
      );
      return;
    }
    return u;
  }
};
a(Un, "NeonPool");
var On = Un;
Ge();
var ct = we(ot());
h();
var Io = we(Ir());
function jl(r) {
  return Object.entries(r).reduce((t, [n, i]) => (i != null && (t[n] = i), t), /* @__PURE__ */ Object.create(null));
}
a(jl, "toConnectionOptions");
function $l(r) {
  return Object.entries(r).reduce((t, [n, i]) => {
    if (n === "ssl") {
      let s = i;
      typeof s == "boolean" && (t[n] = s), typeof s == "object" && (t[n] = jl(s));
    } else if (i != null) if (n === "port") {
      if (i !== "") {
        let s = parseInt(i, 10);
        if (isNaN(s)) throw new Error(`Invalid ${n}: ${i}`);
        t[n] = s;
      }
    } else t[n] = i;
    return t;
  }, /* @__PURE__ */ Object.create(null));
}
a($l, "toClientConfig");
function Gl(r) {
  return $l((0, Io.parse)(r));
}
a(
  Gl,
  "parseIntoClientConfig"
);
var export_DatabaseError = ct.DatabaseError;
var export_defaults = ct.defaults;
var export_escapeIdentifier = ct.escapeIdentifier;
var export_escapeLiteral = ct.escapeLiteral;
var export_types = ct.types;

// modules/audit-sql.mjs
var AUDIT_SQL = Object.freeze({
  registrationCreated: `
    INSERT INTO public.audit_log(event_type,entity_type,entity_id,details)
    VALUES('checkout_created','user',$1,
      jsonb_build_object('plan_id',$2::text,'provider','stripe','provider_order_id',$3::text))
  `,
  renewalCheckoutCreated: `
    INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details)
    VALUES($1,'membership_renewal_checkout_created','subscription',$2,
      jsonb_build_object('plan_id',$3::text,'provider','stripe','provider_order_id',$4::text))
  `,
  paymentConfirmed: `
    INSERT INTO public.audit_log(event_type,entity_type,entity_id,details)
    VALUES('stripe_payment_confirmed','payment',$1,
      jsonb_build_object('provider','stripe','provider_order_id',$2::text,
        'checkout_session_id',$3::text,'payment_link_id',$4::text,'amount_cents',$5::bigint))
  `,
  systemOpened: `
    INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details)
    VALUES($1,'system_opened','system',$2,
      jsonb_build_object('system_code',$3::text))
  `
});

// modules/session-cookie.mjs
var SESSION_COOKIE_NAME = "__Host-southstar_hub_session";
function readSessionCookie(cookieHeader) {
  if (typeof cookieHeader !== "string" || !cookieHeader) return null;
  for (const segment of cookieHeader.split(";")) {
    const separator = segment.indexOf("=");
    if (separator < 0) continue;
    const name = segment.slice(0, separator).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const value = segment.slice(separator + 1).trim();
    return /^[A-Za-z0-9_-]{40,100}$/.test(value) ? value : null;
  }
  return null;
}
function buildSessionCookie(token, maxAgeSeconds) {
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(String(token)) || !Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1) {
    throw new TypeError("A valid opaque session token and positive lifetime are required.");
  }
  return SESSION_COOKIE_NAME + "=" + token + "; Path=/; Max-Age=" + maxAgeSeconds + "; Secure; HttpOnly; SameSite=None; Partitioned";
}
function clearSessionCookie() {
  return SESSION_COOKIE_NAME + "=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=None; Partitioned";
}

// modules/security-identifiers.mjs
import { createHash } from "node:crypto";
function loginAttemptKey(username, address) {
  const normalized = String(username || "").trim().toLowerCase();
  const client = String(address || "unknown").trim().slice(0, 100);
  return createHash("sha256").update(normalized + "\0" + client).digest("hex");
}
function deviceIdentityKey(value) {
  const identifier = String(value || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(identifier)) return null;
  return createHash("sha256").update("device:" + identifier).digest("hex");
}

// modules/neon-pooler.mjs
function pooledNeonConnectionString(connectionString, label = "Neon") {
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    throw new Error(label + " database connection is not configured.");
  }
  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error(label + " database connection URL is invalid.");
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw new Error(label + " database connection must use PostgreSQL.");
  }
  const labels = parsed.hostname.split(".");
  if (!labels[0]?.startsWith("ep-")) {
    throw new Error(label + " database connection is not a Neon compute endpoint.");
  }
  if (!labels[0].endsWith("-pooler")) labels[0] += "-pooler";
  parsed.hostname = labels.join(".");
  return parsed.toString();
}

// modules/stripe-checkout.mjs
function buildStripePaymentLink(paymentLink, orderId) {
  if (typeof paymentLink !== "string" || typeof orderId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    throw new TypeError("A valid Stripe Payment Link and order reference are required.");
  }
  const url = new URL(paymentLink);
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "buy.stripe.com") {
    throw new TypeError("The configured Stripe Payment Link is not trusted.");
  }
  url.searchParams.set("client_reference_id", orderId);
  return url.toString();
}

// modules/stripe-payment-links.mjs
var VALID_PLAN_CODE = /^[a-z0-9-]{1,64}$/;
var VALID_LINK_ID = /^plink_[A-Za-z0-9]+$/;
function safeEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const id = typeof entry.id === "string" ? entry.id.trim() : "";
  const rawUrl = typeof entry.url === "string" ? entry.url.trim() : "";
  if (!VALID_LINK_ID.test(id) || !rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "buy.stripe.com" || url.username || url.password || url.port || url.search || url.hash || !/^\/[A-Za-z0-9]+$/.test(url.pathname)) return null;
    return { id, url: url.origin + url.pathname };
  } catch {
    return null;
  }
}
function parseStripePaymentLinks(value) {
  let source = value;
  if (typeof source === "string") {
    try {
      source = source ? JSON.parse(source) : {};
    } catch {
      return {};
    }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  const result = {}, usedIds = /* @__PURE__ */ new Set();
  for (const [planCode, entry] of Object.entries(source)) {
    if (!VALID_PLAN_CODE.test(planCode)) continue;
    const safe = safeEntry(entry);
    if (!safe || usedIds.has(safe.id)) continue;
    result[planCode] = safe;
    usedIds.add(safe.id);
  }
  return result;
}
function resolvePlanStripePaymentLink(planCode, configuredLinks, fallbackUrl = "", fallbackId = "") {
  const links = parseStripePaymentLinks(configuredLinks);
  if (links[planCode]) return links[planCode];
  if (planCode !== "essential-monthly") return null;
  return safeEntry({ id: fallbackId, url: fallbackUrl });
}
function stripePaymentLinkMatchesCheckoutUrl(checkoutUrl, configuredLink, orderReference) {
  if (!configuredLink || typeof checkoutUrl !== "string" || typeof orderReference !== "string") return false;
  try {
    const actual = new URL(checkoutUrl), expected = new URL(configuredLink.url);
    return actual.origin === expected.origin && actual.pathname === expected.pathname && actual.searchParams.get("client_reference_id") === orderReference && actual.searchParams.getAll("client_reference_id").length === 1;
  } catch {
    return false;
  }
}
function hasCompleteStripePaymentLinks(configuredLinks, fallbackUrl = "", fallbackId = "") {
  const required = ["essential-monthly", "plus-monthly", "premium-monthly", "family-premium-monthly", "family-advanced-monthly"];
  const resolved = required.map((code) => resolvePlanStripePaymentLink(code, configuredLinks, fallbackUrl, fallbackId));
  return resolved.every(Boolean) && new Set(resolved.map((item) => item.id)).size === required.length;
}

// modules/registration-flow.mjs
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function createRegistrationHandler(dependencies) {
  const {
    pool: pool2,
    bodyOf: bodyOf2,
    json: json2,
    usernameOf: usernameOf2,
    passwordHash: passwordHash2,
    passwordMatches: passwordMatches2,
    randomUUID: randomUUID2,
    STRIPE_PAYMENT_LINK: STRIPE_PAYMENT_LINK2,
    STRIPE_PAYMENT_LINK_ID: STRIPE_PAYMENT_LINK_ID2,
    STRIPE_PAYMENT_LINKS: STRIPE_PAYMENT_LINKS2 = {},
    STRIPE_SECRET_KEY: STRIPE_SECRET_KEY2 = "",
    stripeFetch = globalThis.fetch,
    AUDIT_SQL: AUDIT_SQL2,
    createPendingRegistrationSession: createPendingRegistrationSession2,
    buildSessionCookie: buildSessionCookie2,
    PENDING_SESSION_MAX_AGE: PENDING_SESSION_MAX_AGE2,
    commitDirectoryRegistration: commitDirectoryRegistration2
  } = dependencies;
  return async function createCheckout2(req, origin) {
    const body = await bodyOf2(req);
    const username = usernameOf2(body.username);
    const password = typeof body.password === "string" ? body.password : "";
    const passwordConfirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
    const planId = typeof body.planId === "string" ? body.planId : "";
    const termsAccepted = body.termsAccepted === true;
    const privacyAccepted = body.privacyAccepted === true;
    if (!/^[A-Za-z0-9._-]{3,24}$/.test(username) || password.length < 10 || password.length > 64 || password !== passwordConfirmation || !UUID.test(planId) || !termsAccepted || !privacyAccepted) {
      return json2({ error: "invalid_registration", message: "Check your account details, choose a plan that is available, and accept the current Terms and Privacy Notice." }, 400, origin);
    }
    const dynamicCheckoutReady = /^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY2) && typeof stripeFetch === "function";
    const planResult = await pool2.query(
      "SELECT id,code,name,price_cents,currency,billing_interval,is_active,is_purchasable,family_seats,stripe_product_id,billing_mode,stripe_recurring_price_id FROM public.plans WHERE id=$1 LIMIT 1",
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan || plan.is_active !== true || plan.is_purchasable !== true || !Number.isSafeInteger(Number(plan.price_cents)) || Number(plan.price_cents) < 100 || plan.currency !== "BRL" || plan.billing_interval !== "monthly") {
      return json2({ error: "plan_unavailable", message: "This membership is not currently available for purchase." }, 409, origin);
    }
    const staticPaymentLink = resolvePlanStripePaymentLink(plan.code, STRIPE_PAYMENT_LINKS2, STRIPE_PAYMENT_LINK2, STRIPE_PAYMENT_LINK_ID2);
    const recurringSubscriptionCheckout = plan.billing_mode === "stripe_subscription";
    if (recurringSubscriptionCheckout && (typeof plan.stripe_recurring_price_id !== "string" || !/^price_[A-Za-z0-9]+$/.test(plan.stripe_recurring_price_id) || !staticPaymentLink)) {
      return json2({ error: "recurring_checkout_unavailable", message: "The recurring Stripe price and its plan-specific subscription Payment Link must both be configured before this plan can be sold." }, 503, origin);
    }
    const useDynamicCheckout = dynamicCheckoutReady && !recurringSubscriptionCheckout;
    if (!useDynamicCheckout && !staticPaymentLink) {
      return json2({ error: "payment_service_unavailable", message: "Secure checkout is not configured for this membership. No payment has been started." }, 503, origin);
    }
    const normalized = username.toLowerCase();
    const passwordDigest = await passwordHash2(password);
    const client = await pool2.connect();
    let createdUser = null;
    let payment = null;
    let reused = false;
    try {
      await client.query("BEGIN");
      const existing = await client.query(
        "SELECT id,username,password_hash,status FROM public.users WHERE username_normalized=$1 FOR UPDATE",
        [normalized]
      );
      if (existing.rowCount) {
        const row = existing.rows[0];
        const matches = await passwordMatches2(password, row.password_hash);
        if (row.status !== "pending" || !matches) {
          await client.query("ROLLBACK");
          return json2({ error: "registration_unavailable", message: "This registration cannot be completed with the supplied details." }, 409, origin);
        }
        createdUser = row;
      } else {
        const inserted = await client.query(
          "INSERT INTO public.users(username,username_normalized,password_hash,status,role,account_type) VALUES($1,$2,$3,'pending','customer',$4) RETURNING id,username,password_hash,status",
          [username, normalized, passwordDigest, Number(plan.family_seats || 0) > 0 ? "family_owner" : "individual"]
        );
        createdUser = inserted.rows[0];
      }
      await client.query(
        "UPDATE public.users SET account_type=$2,updated_at=NOW() WHERE id=$1 AND status='pending'",
        [createdUser.id, Number(plan.family_seats || 0) > 0 ? "family_owner" : "individual"]
      );
      await client.query(
        "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,accepted_at,acceptance_source) VALUES($1,'legal-20261230-r5','legal-20261230-r5',NOW(),'registration') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
        [createdUser.id]
      );
      const pendingResult = await client.query(
        "SELECT pay.id,pay.status,pay.provider_payment_id,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.amount_cents,sub.id AS subscription_id,sub.plan_id,p.name AS plan_name,p.stripe_product_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub",
        [createdUser.id]
      );
      if (pendingResult.rows.length > 1) {
        await client.query("ROLLBACK");
        return json2({ error: "duplicate_checkout_conflict", message: "More than one pending checkout exists for this account. Contact support before paying again." }, 409, origin);
      }
      const pending = pendingResult.rows[0] || null;
      if (pending && pending.plan_id !== planId) {
        await client.query("ROLLBACK");
        return json2({ error: "checkout_plan_locked", message: "An existing payment is already associated with a different membership. Complete or resolve it before starting another checkout." }, 409, origin);
      }
      if (pending) {
        const pendingDynamicCheckout = typeof pending.provider_payment_id === "string" && pending.provider_payment_id.startsWith("cs_") && typeof pending.checkout_url === "string" && pending.checkout_url.startsWith("https://checkout.stripe.com/");
        const pendingStaticCheckout = stripePaymentLinkMatchesCheckoutUrl(pending.checkout_url, staticPaymentLink, pending.provider_order_id);
        const checkoutUrl = pendingDynamicCheckout || pendingStaticCheckout ? pending.checkout_url : useDynamicCheckout ? null : buildStripePaymentLink(staticPaymentLink.url, pending.provider_order_id);
        if (checkoutUrl && checkoutUrl !== pending.checkout_url) {
          await client.query("UPDATE public.payments SET checkout_url=$2 WHERE id=$1", [pending.id, checkoutUrl]);
        }
        payment = {
          id: pending.id,
          user_id: createdUser.id,
          subscription_id: pending.subscription_id,
          plan_id: pending.plan_id,
          plan_name: pending.plan_name,
          stripe_product_id: pending.stripe_product_id,
          provider: "stripe",
          provider_order_id: pending.provider_order_id,
          provider_payment_id: pending.provider_payment_id,
          checkout_url: checkoutUrl,
          amount_cents: pending.amount_cents
        };
        reused = true;
      } else {
        const subscriptionResult = await client.query(
          "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,billing_interval,cancel_at_period_end,billing_mode) VALUES($1,$2,'pending_review',$3,'BRL','monthly',FALSE,$4) RETURNING id",
          [createdUser.id, plan.id, plan.price_cents, plan.billing_mode === "stripe_subscription" && typeof plan.stripe_recurring_price_id === "string" && plan.stripe_recurring_price_id.startsWith("price_") ? "stripe_subscription" : "manual"]
        );
        const subscriptionId = subscriptionResult.rows[0].id;
        const orderId = randomUUID2();
        const checkoutUrl = useDynamicCheckout ? null : buildStripePaymentLink(staticPaymentLink.url, orderId);
        const paymentResult = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'stripe',$3,$4,$5,$6,'BRL','pending_review',NULL) RETURNING id,provider_payment_id,provider_order_id,checkout_url,amount_cents",
          [createdUser.id, subscriptionId, "pending:" + orderId, orderId, checkoutUrl, plan.price_cents]
        );
        payment = {
          ...paymentResult.rows[0],
          user_id: createdUser.id,
          subscription_id: subscriptionId,
          plan_id: plan.id,
          plan_name: plan.name,
          stripe_product_id: plan.stripe_product_id,
          provider: "stripe"
        };
        await client.query(AUDIT_SQL2.registrationCreated, [createdUser.id, plan.id, orderId]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      if (error.code === "23505") {
        return json2({ error: "registration_unavailable", message: "This registration cannot be completed with the supplied details." }, 409, origin);
      }
      console.error("[hub-api] Stripe registration persistence failed", error.message);
      return json2({ error: "account_record_failed", message: "The account and payment record could not be saved. No checkout was opened and no payment should be made." }, 503, origin);
    } finally {
      client.release();
    }
    try {
      await commitDirectoryRegistration2(createdUser.id, createdUser.username, payment, "pending");
    } catch (error) {
      console.error("[hub-api] Stripe registration routing failed", error.message);
      return json2({ error: "account_routing_unavailable", message: "Your pending account was saved, but account routing could not be completed. Retry this registration before paying." }, 503, origin);
    }
    if (useDynamicCheckout) {
      try {
        const reusableStaticCheckout = stripePaymentLinkMatchesCheckoutUrl(payment.checkout_url, staticPaymentLink, payment.provider_order_id);
        if (!reusableStaticCheckout && !(payment.provider_payment_id?.startsWith("cs_") && payment.checkout_url?.startsWith("https://checkout.stripe.com/"))) {
          const params = new URLSearchParams();
          params.set("mode", "payment");
          params.set("client_reference_id", payment.provider_order_id);
          params.set("line_items[0][quantity]", "1");
          params.set("line_items[0][price_data][currency]", "brl");
          params.set("line_items[0][price_data][unit_amount]", String(payment.amount_cents));
          if (typeof payment.stripe_product_id === "string" && /^prod_[A-Za-z0-9]+$/.test(payment.stripe_product_id)) {
            params.set("line_items[0][price_data][product]", payment.stripe_product_id);
          } else {
            params.set("line_items[0][price_data][product_data][name]", "Southstabr " + payment.plan_name + " membership");
            params.set("line_items[0][price_data][product_data][description]", "One-time payment for 30 days. Manual renewal; no automatic debit.");
          }
          params.set("success_url", "https://southstabr.github.io/dashboard/?billing=success&order=" + encodeURIComponent(payment.provider_order_id));
          params.set("cancel_url", "https://southstabr.github.io/register/?billing=cancelled&order=" + encodeURIComponent(payment.provider_order_id));
          const metadata = { source: "southstabr_core", payment_id: payment.id, plan_id: payment.plan_id, user_id: createdUser.id, billing_model: "one_time_30_days" };
          for (const [key, value] of Object.entries(metadata)) {
            params.set("metadata[" + key + "]", String(value));
            params.set("payment_intent_data[metadata][" + key + "]", String(value));
          }
          const response = await stripeFetch("https://api.stripe.com/v1/checkout/sessions", {
            method: "POST",
            headers: { Authorization: "Bearer " + STRIPE_SECRET_KEY2, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": "southstabr-registration-" + payment.id },
            body: params.toString()
          });
          const session = await response.json().catch(() => ({}));
          if (!response.ok || typeof session.id !== "string" || !session.id.startsWith("cs_") || typeof session.url !== "string" || !session.url.startsWith("https://checkout.stripe.com/"))
            throw new Error(session?.error?.message || "Stripe registration checkout could not be created.");
          const saved = await pool2.query("UPDATE public.payments SET provider_payment_id=$2,checkout_url=$3,checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review'", [payment.id, session.id, session.url]);
          if (!saved.rowCount) {
            const current = await pool2.query("SELECT status,provider_payment_id FROM public.payments WHERE id=$1", [payment.id]);
            const webhookAlreadySettled = current.rows[0]?.status === "approved" && current.rows[0]?.provider_payment_id === session.id;
            if (!webhookAlreadySettled) throw new Error("The registration payment record could not be updated with the Stripe Checkout Session.");
          }
          payment.provider_payment_id = session.id;
          payment.checkout_url = session.url;
        }
      } catch (error) {
        console.error("[hub-api] Dynamic registration checkout failed", error.message);
        return json2({ error: "stripe_checkout_failed", message: "The account record is saved, but secure checkout could not be created. Do not pay through an older or unrelated link; retry the same registration to resume safely." }, 502, origin);
      }
    }
    if (!payment.checkout_url) return json2({ error: "checkout_unavailable", message: "No secure checkout URL is available. No payment has been started." }, 503, origin);
    const token = await createPendingRegistrationSession2(createdUser.id, req);
    return json2({
      ok: true,
      status: "awaiting_payment",
      existingCheckout: reused,
      orderReference: payment.provider_order_id,
      checkoutUrl: payment.checkout_url,
      amountCents: payment.amount_cents,
      currency: "BRL",
      accessDays: 30,
      renewal: recurringSubscriptionCheckout ? "automatic" : "manual"
    }, reused ? 200 : 201, origin, {
      "Set-Cookie": buildSessionCookie2(token, PENDING_SESSION_MAX_AGE2)
    });
  };
}

// modules/payment-flow.mjs
import { createHash as createHash2, createHmac, timingSafeEqual } from "node:crypto";

// modules/stripe-mode.mjs
function stripeEventMatchesConfiguredMode(event, secretKey = "") {
  const key = String(secretKey || "");
  if (/^(?:sk|rk)_test_[A-Za-z0-9]+$/.test(key)) return event?.livemode === false;
  if (/^(?:sk|rk)_live_[A-Za-z0-9]+$/.test(key)) return event?.livemode === true;
  return key.length === 0 && event?.livemode === true;
}

// modules/payment-flow.mjs
function verifyStripeWebhookSignature(rawBody, signatureHeader, secret, now = Date.now(), toleranceSeconds = 300) {
  if (typeof rawBody !== "string" || typeof signatureHeader !== "string" || !secret) return false;
  const fields = signatureHeader.split(",").map((part) => part.trim().split("=", 2));
  const timestamp = fields.find(([key]) => key === "t")?.[1];
  const signatures = fields.filter(([key]) => key === "v1").map(([, value]) => value).filter(Boolean);
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(Math.floor(now / 1e3) - seconds) > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret).update(timestamp + "." + rawBody, "utf8").digest();
  return signatures.some((value) => {
    if (!/^[a-f0-9]{64}$/i.test(value)) return false;
    const supplied = Buffer.from(value, "hex");
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  });
}
function createPaymentHandlers(dependencies) {
  const {
    pool: pool2,
    json: json2,
    STRIPE_WEBHOOK_SECRET: STRIPE_WEBHOOK_SECRET2,
    STRIPE_PAYMENT_LINK: STRIPE_PAYMENT_LINK2,
    STRIPE_PAYMENT_LINK_ID: STRIPE_PAYMENT_LINK_ID2,
    STRIPE_PAYMENT_LINKS: STRIPE_PAYMENT_LINKS2 = {},
    STRIPE_SECRET_KEY: STRIPE_SECRET_KEY2 = "",
    AUDIT_SQL: AUDIT_SQL2,
    onPaymentConfirmed = async () => {
    },
    onChargeWebhook = async () => null
  } = dependencies;
  async function updateEvent(eventRowId, status, result) {
    await pool2.query(
      "UPDATE public.payment_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1",
      [eventRowId, status, JSON.stringify(result || {})]
    );
  }
  async function handleRecurringInvoice(event, invoice) {
    const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : typeof invoice.subscription?.id === "string" ? invoice.subscription.id : "";
    const invoiceId = typeof invoice.id === "string" ? invoice.id : "";
    if (!subscriptionId.startsWith("sub_") || !invoiceId.startsWith("in_")) {
      return { ok: true, ignored: true, reason: "invalid_recurring_invoice_reference" };
    }
    const lookup = await pool2.query(
      "SELECT s.id,s.user_id,s.plan_id,s.status,s.price_cents,s.currency,s.provider_subscription_id,s.provider_customer_id,s.billing_mode,p.code AS plan_code,p.stripe_recurring_price_id FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.provider_subscription_id=$1 LIMIT 1",
      [subscriptionId]
    );
    const subscription = lookup.rows[0] || null;
    if (!subscription || subscription.billing_mode !== "stripe_subscription" || !subscription.stripe_recurring_price_id) {
      return { ok: true, ignored: true, reason: "recurring_subscription_not_mapped" };
    }
    const eventHash = createHash2("sha256").update(JSON.stringify(event)).digest("hex");
    const priorPayment = await pool2.query("SELECT id FROM public.payments WHERE provider_invoice_id=$1 LIMIT 1", [invoiceId]);
    const eventInsert = await pool2.query(
      "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW() WHERE public.payment_events.processing_status IN ('received','failed') RETURNING id",
      [event.id, priorPayment.rows[0]?.id || null, event.type, eventHash]
    );
    if (!eventInsert.rowCount) return { ok: true, duplicate: true };
    const eventRowId = eventInsert.rows[0].id;
    const finish = (status, result, paymentId2 = null) => pool2.query(
      "UPDATE public.payment_events SET payment_id=COALESCE($2,payment_id),processing_status=$3,processed_at=NOW(),result=$4::jsonb WHERE id=$1",
      [eventRowId, paymentId2, status, JSON.stringify(result || {})]
    );
    if (invoice.billing_reason === "subscription_create") {
      await finish("processed", { initialSubscriptionInvoice: true, coveredByCheckout: true });
      return { ok: true, processed: true, initialSubscriptionInvoice: true };
    }
    const lines = Array.isArray(invoice.lines?.data) ? invoice.lines.data : [];
    const recurringLines = lines.filter((line) => {
      const priceId = typeof line.price === "string" ? line.price : line.price?.id || line.pricing?.price_details?.price;
      return priceId === subscription.stripe_recurring_price_id && line.type === "subscription";
    });
    const period = recurringLines[0]?.period || lines[0]?.period || {};
    const periodStart = Number(period.start || invoice.period_start);
    const periodEnd = Number(period.end || invoice.period_end);
    const currency = String(invoice.currency || "").toUpperCase();
    const expectedAmount = Number(subscription.price_cents);
    const providerCustomerId = typeof invoice.customer === "string" ? invoice.customer : typeof invoice.customer?.id === "string" ? invoice.customer.id : null;
    const lineAmount = recurringLines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
    const paid = event.type === "invoice.paid";
    const invoiceAmount = Number(paid ? invoice.amount_paid : invoice.amount_due);
    const valid = ["subscription_cycle", "subscription_update"].includes(invoice.billing_reason) && recurringLines.length === 1 && lines.length === 1 && Number.isSafeInteger(expectedAmount) && expectedAmount > 0 && Number.isSafeInteger(invoiceAmount) && invoiceAmount === expectedAmount && lineAmount === expectedAmount && currency === String(subscription.currency).trim().toUpperCase() && Number.isSafeInteger(periodStart) && Number.isSafeInteger(periodEnd) && periodEnd > periodStart && (!subscription.provider_customer_id || subscription.provider_customer_id === providerCustomerId);
    if (!valid) {
      await finish("manual_review", {
        reason: "recurring_invoice_does_not_match_subscription",
        billingReason: invoice.billing_reason || null,
        amount: invoiceAmount,
        currency,
        expectedAmount,
        recurringPriceId: subscription.stripe_recurring_price_id
      });
      return { ok: true, manualReview: true, reason: "recurring_invoice_mismatch" };
    }
    const client = await pool2.connect();
    let paymentId = null;
    let syncUserId = null;
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT s.id,s.user_id,s.status,s.price_cents,s.currency,s.provider_customer_id,s.provider_subscription_id,s.billing_mode,p.stripe_recurring_price_id FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.id=$1 FOR UPDATE OF s",
        [subscription.id]
      );
      const current = locked.rows[0];
      if (!current || current.billing_mode !== "stripe_subscription" || current.provider_subscription_id !== subscriptionId || current.stripe_recurring_price_id !== subscription.stripe_recurring_price_id || Number(current.price_cents) !== expectedAmount || current.provider_customer_id && current.provider_customer_id !== providerCustomerId) {
        await client.query("ROLLBACK");
        await finish("manual_review", { reason: "subscription_changed_during_invoice_processing" });
        return { ok: true, manualReview: true };
      }
      const existing = await client.query(
        "SELECT id,status FROM public.payments WHERE provider_invoice_id=$1 FOR UPDATE",
        [invoiceId]
      );
      const paymentIntentId = typeof invoice.payment_intent === "string" ? invoice.payment_intent : typeof invoice.payment_intent?.id === "string" ? invoice.payment_intent.id : null;
      const paidAt = Number(invoice.status_transitions?.paid_at || invoice.created || Math.floor(Date.now() / 1e3));
      const dueAt = invoice.due_date ? new Date(Number(invoice.due_date) * 1e3).toISOString() : null;
      const invoiceUrl = typeof invoice.hosted_invoice_url === "string" ? invoice.hosted_invoice_url : null;
      if (existing.rowCount) {
        paymentId = existing.rows[0].id;
        if (paid) {
          await client.query(
            "UPDATE public.payments SET status='approved',amount_cents=$2,currency=$3,provider_payment_id=$4,provider_transaction_id=$5,provider_paid_amount_cents=$2,payment_confirmed_at=to_timestamp($6),paid_at=to_timestamp($6),provider_receipt_url=COALESCE($7,provider_receipt_url) WHERE id=$1 AND provider_invoice_id=$8",
            [paymentId, invoiceAmount, currency, invoiceId, paymentIntentId, paidAt, invoiceUrl, invoiceId]
          );
        } else {
          await client.query(
            "UPDATE public.payments SET status=CASE WHEN status='approved' THEN status ELSE 'pending_review' END,due_at=COALESCE($2,due_at),provider_receipt_url=COALESCE($3,provider_receipt_url) WHERE id=$1 AND provider_invoice_id=$4",
            [paymentId, dueAt, invoiceUrl, invoiceId]
          );
        }
      } else {
        const inserted = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_invoice_id,provider_transaction_id,amount_cents,currency,status,due_at,paid_at,payment_confirmed_at,provider_paid_amount_cents,provider_receipt_url) VALUES($1,$2,'stripe',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id",
          [
            current.user_id,
            current.id,
            invoiceId,
            invoiceId,
            paymentIntentId,
            invoiceAmount,
            currency,
            paid ? "approved" : "pending_review",
            dueAt,
            paid ? new Date(paidAt * 1e3).toISOString() : null,
            paid ? new Date(paidAt * 1e3).toISOString() : null,
            paid ? invoiceAmount : null,
            invoiceUrl
          ]
        );
        paymentId = inserted.rows[0].id;
      }
      const periodStartIso = new Date(periodStart * 1e3).toISOString();
      const periodEndIso = new Date(periodEnd * 1e3).toISOString();
      const effectivePaid = paid || existing.rows[0]?.status === "approved";
      await client.query(
        "UPDATE public.subscriptions SET status=$2,current_period_start=$3,current_period_end=$4,next_billing_at=$4,provider_customer_id=COALESCE(provider_customer_id,$5),updated_at=NOW() WHERE id=$1",
        [current.id, effectivePaid ? "active" : "past_due", periodStartIso, periodEndIso, providerCustomerId]
      );
      await client.query(
        "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,$2,'subscription',$3,$4::jsonb)",
        [
          current.user_id,
          paid ? "subscription_invoice_paid" : "subscription_invoice_payment_failed",
          current.id,
          JSON.stringify({ invoiceId, amountCents: invoiceAmount, currency, periodStart: periodStartIso, periodEnd: periodEndIso, paymentId })
        ]
      );
      await finish("processed", { invoiceId, paid, amountCents: invoiceAmount, periodStart: periodStartIso, periodEnd: periodEndIso }, paymentId);
      await client.query("COMMIT");
      if (paid) syncUserId = current.user_id;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      await finish("failed", { reason: "recurring_invoice_database_processing_failed" }).catch(() => {
      });
      console.error("[hub-api] recurring Stripe invoice processing failed", error.message);
      return { ok: false, error: "recurring_invoice_processing_failed" };
    } finally {
      client.release();
    }
    try {
      if (syncUserId) await onPaymentConfirmed(syncUserId);
    } catch (error) {
      console.error("[hub-api] recurring subscription directory sync failed", error.message);
      return { ok: false, error: "recurring_subscription_sync_failed" };
    }
    return { ok: true, processed: true, paid, paymentId };
  }
  async function stripeWebhook2(req) {
    if (!STRIPE_WEBHOOK_SECRET2 || !STRIPE_PAYMENT_LINK_ID2 && !STRIPE_SECRET_KEY2) return json2({ error: "stripe_not_configured" }, 503);
    const rawBody = await req.text();
    if (rawBody.length > 1024 * 1024) return json2({ error: "payload_too_large" }, 413);
    if (!verifyStripeWebhookSignature(rawBody, req.headers.get("stripe-signature") || "", STRIPE_WEBHOOK_SECRET2)) {
      return json2({ error: "invalid_signature" }, 400);
    }
    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return json2({ error: "invalid_event_json" }, 400);
    }
    if (typeof event.id !== "string" || !event.id.startsWith("evt_") || typeof event.type !== "string") {
      return json2({ error: "invalid_event" }, 400);
    }
    if (!stripeEventMatchesConfiguredMode(event, STRIPE_SECRET_KEY2)) return json2({ ok: true, ignored: true, reason: "livemode_mismatch" }, 200);
    const supported = /* @__PURE__ */ new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired", "charge.refunded", "invoice.paid", "invoice.payment_failed"]);
    if (!supported.has(event.type)) return json2({ ok: true, ignored: true }, 200);
    const session = event.data?.object || {};
    if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      const recurring = await handleRecurringInvoice(event, session);
      return json2(recurring, recurring?.ok === false ? 500 : 200);
    }
    const chargeOutcome = await onChargeWebhook(event);
    if (chargeOutcome) return json2(chargeOutcome, 200);
    const orderReference = typeof session.client_reference_id === "string" ? session.client_reference_id : "";
    const paymentResult = orderReference ? await pool2.query(
      "SELECT pay.id,pay.user_id,pay.subscription_id,pay.status,pay.amount_cents,pay.currency,pay.provider_payment_id,pay.provider_order_id,p.code AS plan_code,p.id AS plan_id,p.stripe_product_id,p.stripe_price_id,p.stripe_recurring_price_id,sub.billing_mode AS billing_mode FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id WHERE pay.provider='stripe' AND pay.provider_order_id=$1 LIMIT 1",
      [orderReference]
    ) : { rows: [] };
    const payment = paymentResult.rows[0] || null;
    const payloadHash = createHash2("sha256").update(rawBody).digest("hex");
    const insertedEvent = await pool2.query(
      "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW() WHERE public.payment_events.processing_status IN ('received','failed') RETURNING id",
      [event.id, payment?.id || null, event.type, payloadHash]
    );
    if (!insertedEvent.rowCount) return json2({ ok: true, duplicate: true }, 200);
    const eventRowId = insertedEvent.rows[0].id;
    if (!payment) {
      await updateEvent(eventRowId, "ignored", { reason: "order_reference_not_found" });
      return json2({ ok: true, ignored: true }, 200);
    }
    if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      const client2 = await pool2.connect();
      let expired = false;
      try {
        await client2.query("BEGIN");
        const locked = await client2.query(
          "SELECT pay.id,pay.status,pay.subscription_id FROM public.payments pay WHERE pay.id=$1 FOR UPDATE",
          [payment.id]
        );
        const current = locked.rows[0];
        if (!current) {
          await client2.query(
            "UPDATE public.payment_events SET processing_status='ignored',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ reason: "payment_record_disappeared" })]
          );
          await client2.query("COMMIT");
          return json2({ ok: true, ignored: true }, 200);
        }
        if (current.status === "pending_review") {
          await client2.query(
            "UPDATE public.payments SET status='expired' WHERE id=$1 AND status='pending_review'",
            [current.id]
          );
          await client2.query(
            "UPDATE public.subscriptions SET status='expired',updated_at=NOW() WHERE id=$1 AND status='pending_review'",
            [current.subscription_id]
          );
          expired = true;
        }
        await client2.query(
          "UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ reason: event.type, paymentExpired: expired })]
        );
        await client2.query("COMMIT");
      } catch (error) {
        await client2.query("ROLLBACK").catch(() => {
        });
        await updateEvent(eventRowId, "failed", { reason: "checkout_expiry_processing_failed" }).catch(() => {
        });
        console.error("[hub-api] Stripe checkout expiry processing failed", error.message);
        return json2({ error: "payment_expiry_processing_failed" }, 500);
      } finally {
        client2.release();
      }
      return json2({ ok: true, expired }, 200);
    }
    if (event.type === "checkout.session.completed" && session.payment_status !== "paid") {
      await updateEvent(eventRowId, "processed", { reason: "awaiting_async_payment_confirmation" });
      return json2({ ok: true, pending: true }, 200);
    }
    const sessionId = typeof session.id === "string" ? session.id : "";
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : typeof session.payment_intent?.id === "string" ? session.payment_intent.id : "";
    const customerId = typeof session.customer === "string" ? session.customer : typeof session.customer?.id === "string" ? session.customer.id : "";
    const configuredPlanPaymentLink = resolvePlanStripePaymentLink(
      payment.plan_code,
      STRIPE_PAYMENT_LINKS2,
      STRIPE_PAYMENT_LINK2,
      STRIPE_PAYMENT_LINK_ID2
    );
    const legacyPaymentLink = Boolean(configuredPlanPaymentLink) && session.payment_link === configuredPlanPaymentLink.id && payment.billing_mode !== "stripe_subscription";
    const recurringPaymentLink = configuredPlanPaymentLink?.id === session.payment_link && payment.billing_mode === "stripe_subscription" && typeof payment.stripe_recurring_price_id === "string" && payment.stripe_recurring_price_id.startsWith("price_") && typeof session.subscription === "string" && session.subscription.startsWith("sub_");
    const apiCreatedCheckout = !session.payment_link && session.metadata?.source === "southstabr_core" && session.metadata?.payment_id === payment.id && session.metadata?.plan_id === payment.plan_id && session.metadata?.user_id === payment.user_id;
    const validPaymentFields = sessionId.startsWith("cs_") && stripeEventMatchesConfiguredMode({ livemode: session.livemode }, STRIPE_SECRET_KEY2) && session.client_reference_id === orderReference && session.status === "complete" && session.payment_status === "paid" && String(session.currency || "").toLowerCase() === String(payment.currency || "").toLowerCase() && Number(session.amount_total) === Number(payment.amount_cents);
    const validSession = validPaymentFields && (legacyPaymentLink && session.mode === "payment" && paymentIntentId.startsWith("pi_") || apiCreatedCheckout && session.mode === "payment" && paymentIntentId.startsWith("pi_") || recurringPaymentLink && session.mode === "subscription");
    if (!validSession) {
      await updateEvent(eventRowId, "manual_review", { reason: "checkout_session_does_not_match_plan_order" });
      return json2({ ok: true, manualReview: true }, 200);
    }
    const client = await pool2.connect();
    let confirmedUserId = null;
    let alreadyConfirmed = false;
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT pay.id,pay.user_id,pay.subscription_id,pay.status,pay.provider_payment_id,pay.provider_transaction_id,pay.provider_order_id,pay.amount_cents,pay.currency FROM public.payments pay WHERE pay.id=$1 FOR UPDATE",
        [payment.id]
      );
      const current = locked.rows[0];
      if (!current) {
        await client.query("ROLLBACK");
        await updateEvent(eventRowId, "ignored", { reason: "payment_record_disappeared" });
        return json2({ ok: true, ignored: true }, 200);
      }
      if (current.status === "approved") {
        if (current.provider_payment_id === session.id) {
          alreadyConfirmed = true;
          confirmedUserId = current.user_id;
          if (customerId) {
            await client.query("UPDATE public.payments SET provider_customer_id=COALESCE(provider_customer_id,$2),provider_product_id=COALESCE(provider_product_id,$3),provider_price_id=COALESCE(provider_price_id,$4) WHERE id=$1", [current.id, customerId, payment.stripe_product_id, payment.stripe_price_id]);
            await client.query("INSERT INTO public.billing_customers(user_id,provider,provider_customer_id,currency) VALUES($1,'stripe',$2,'BRL') ON CONFLICT(provider,provider_customer_id) DO NOTHING", [current.user_id, customerId]);
          }
          await client.query(
            "UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ alreadyConfirmed: true, checkoutSessionId: session.id, customerId: customerId || null })]
          );
          await client.query("COMMIT");
        } else {
          await client.query(
            "UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify({ reason: "second_paid_checkout_for_same_order", checkoutSessionId: session.id })]
          );
          await client.query("COMMIT");
          return json2({ ok: true, manualReview: true }, 200);
        }
      } else if (!["pending_review", "expired"].includes(current.status)) {
        await client.query(
          "UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ reason: "payment_not_eligible_for_approval", status: current.status })]
        );
        await client.query("COMMIT");
        return json2({ ok: true, manualReview: true }, 200);
      } else {
        await client.query(
          "UPDATE public.payments SET status='approved',provider_payment_id=$2,provider_transaction_id=$3,provider_invoice_slug=$4,provider_capture_method='stripe_checkout',provider_paid_amount_cents=$5,provider_customer_id=$6,provider_product_id=$7,provider_price_id=$8,paid_at=NOW(),payment_confirmed_at=NOW() WHERE id=$1",
          [current.id, session.id, paymentIntentId || null, session.payment_link, Number(session.amount_total), customerId || null, payment.stripe_product_id, recurringPaymentLink ? payment.stripe_recurring_price_id : payment.stripe_price_id]
        );
        if (customerId) {
          await client.query("INSERT INTO public.billing_customers(user_id,provider,provider_customer_id,currency) VALUES($1,'stripe',$2,'BRL') ON CONFLICT(provider,provider_customer_id) DO NOTHING", [current.user_id, customerId]);
        }
        await client.query(
          recurringPaymentLink ? "UPDATE public.subscriptions SET status='active',current_period_start=to_timestamp($2),current_period_end=to_timestamp($2)+INTERVAL '1 month',next_billing_at=to_timestamp($2)+INTERVAL '1 month',billing_day=EXTRACT(DAY FROM (to_timestamp($2) AT TIME ZONE 'America/Fortaleza'))::smallint,billing_timezone='America/Fortaleza',billing_mode='stripe_subscription',provider_subscription_id=$3,provider_customer_id=$4,cancel_at_period_end=FALSE,updated_at=NOW() WHERE id=$1" : "UPDATE public.subscriptions SET status='active',current_period_start=NOW(),current_period_end=NOW()+INTERVAL '30 days',cancel_at_period_end=FALSE,updated_at=NOW() WHERE id=$1",
          recurringPaymentLink ? [current.subscription_id, Number(session.created || Math.floor(Date.now() / 1e3)), session.subscription, customerId || null] : [current.subscription_id]
        );
        await client.query("UPDATE public.users SET status='active',updated_at=NOW() WHERE id=$1", [current.user_id]);
        await client.query(AUDIT_SQL2.paymentConfirmed, [current.id, current.provider_order_id, session.id, session.payment_link, Number(session.amount_total)]);
        await client.query(
          "UPDATE public.payment_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventRowId, JSON.stringify({ checkoutSessionId: session.id, paymentIntentId: paymentIntentId || null, customerId: customerId || null, amountCents: Number(session.amount_total), accessDays: 30, billingMode: recurringPaymentLink ? "stripe_subscription" : "manual", providerSubscriptionId: recurringPaymentLink ? session.subscription : null })]
        );
        confirmedUserId = current.user_id;
        await client.query("COMMIT");
      }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      await updateEvent(eventRowId, "failed", { reason: "database_processing_failed" }).catch(() => {
      });
      console.error("[hub-api] Stripe webhook processing failed", error.message);
      return json2({ error: "payment_processing_failed" }, 500);
    } finally {
      client.release();
    }
    try {
      if (confirmedUserId) await onPaymentConfirmed(confirmedUserId);
    } catch (error) {
      await updateEvent(eventRowId, "failed", { reason: "account_directory_sync_failed" }).catch(() => {
      });
      console.error("[hub-api] Stripe account directory sync failed", error.message);
      return json2({ error: "account_activation_sync_failed" }, 500);
    }
    return json2({ ok: true, confirmed: true, alreadyConfirmed }, 200);
  }
  return { stripeWebhook: stripeWebhook2 };
}

// modules/payment-status.mjs
function createPaymentStatusHandler(dependencies) {
  const { pool: pool2, getSessionForRequest: getSessionForRequest2, extendSession: extendSession2, buildSessionCookie: buildSessionCookie2, SESSION_MAX_AGE: SESSION_MAX_AGE2, json: json2 } = dependencies;
  return async function currentPayment2(req, origin) {
    const browserSession = await getSessionForRequest2(req);
    if (!browserSession) return json2({ error: "unauthorized", message: "Your payment session is unavailable. Sign in to continue." }, 401, origin);
    const result = await pool2.query(
      "SELECT pay.id,pay.status,pay.amount_cents,pay.currency,pay.checkout_url,pay.provider_order_id,pay.created_at,p.name AS plan_name,u.status AS user_status FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id JOIN public.plans p ON p.id=sub.plan_id JOIN public.users u ON u.id=pay.user_id WHERE pay.user_id=$1 AND pay.provider='stripe' ORDER BY pay.created_at DESC LIMIT 1",
      [browserSession.user_id]
    );
    const payment = result.rows[0];
    if (!payment) return json2({ error: "payment_not_found", message: "No Stripe payment is associated with this account." }, 404, origin);
    if (payment.status === "approved") {
      await extendSession2(browserSession.id);
      await pool2.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1", [browserSession.user_id]);
      return json2({
        ok: true,
        status: "approved",
        amountCents: payment.amount_cents,
        currency: payment.currency,
        planName: payment.plan_name
      }, 200, origin, { "Set-Cookie": buildSessionCookie2(browserSession.token, SESSION_MAX_AGE2) });
    }
    if (payment.status === "pending_review") {
      return json2({
        ok: true,
        status: payment.checkout_url ? "pending" : "preparing",
        amountCents: payment.amount_cents,
        currency: payment.currency,
        planName: payment.plan_name,
        checkoutUrl: payment.checkout_url,
        orderReference: payment.provider_order_id,
        createdAt: payment.created_at
      }, 200, origin);
    }
    return json2({
      ok: true,
      status: payment.status === "expired" ? "expired" : "unavailable",
      amountCents: payment.amount_cents,
      currency: payment.currency,
      planName: payment.plan_name,
      retryUrl: payment.user_status === "active" ? "/renewal/" : "/register/"
    }, 200, origin);
  };
}

// modules/renewal-flow.mjs
var UUID2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function createRenewalHandler(dependencies) {
  const {
    pool: pool2,
    bodyOf: bodyOf2,
    json: json2,
    identity: identity2,
    randomUUID: randomUUID2,
    STRIPE_PAYMENT_LINK: STRIPE_PAYMENT_LINK2,
    STRIPE_PAYMENT_LINK_ID: STRIPE_PAYMENT_LINK_ID2,
    STRIPE_PAYMENT_LINKS: STRIPE_PAYMENT_LINKS2 = {},
    AUDIT_SQL: AUDIT_SQL2,
    commitDirectoryPayment: commitDirectoryPayment2
  } = dependencies;
  return async function createRenewalCheckout2(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized", message: "Sign in before renewing your membership." }, 401, origin);
    const body = await bodyOf2(req);
    const planId = typeof body.planId === "string" ? body.planId : "";
    if (!UUID2.test(planId)) {
      return json2({ error: "invalid_plan", message: "Choose a membership that is currently available." }, 400, origin);
    }
    const planResult = await pool2.query(
      "SELECT id,code,name,price_cents,currency,billing_interval,is_active,is_purchasable,billing_mode,family_seats FROM public.plans WHERE id=$1 LIMIT 1",
      [planId]
    );
    const plan = planResult.rows[0];
    if (!plan || plan.is_active !== true || plan.is_purchasable !== true || !Number.isSafeInteger(Number(plan.price_cents)) || Number(plan.price_cents) < 100 || plan.currency !== "BRL" || plan.billing_interval !== "monthly") {
      return json2({ error: "plan_unavailable", message: "This membership is not currently available for purchase." }, 409, origin);
    }
    if (plan.billing_mode === "stripe_subscription") {
      return json2({ error: "recurring_checkout_unavailable", message: "Automatic recurring billing is not enabled for this membership. No payment has been started." }, 503, origin);
    }
    const staticPaymentLink = resolvePlanStripePaymentLink(
      plan.code,
      STRIPE_PAYMENT_LINKS2,
      STRIPE_PAYMENT_LINK2,
      STRIPE_PAYMENT_LINK_ID2
    );
    if (!staticPaymentLink) {
      return json2({ error: "payment_service_unavailable", message: "A verified plan-specific Stripe checkout is not configured. No payment has been started." }, 503, origin);
    }
    const familyPlan = Number(plan.family_seats || 0) > 0;
    const client = await pool2.connect();
    let payment = null;
    let reused = false;
    try {
      await client.query("BEGIN");
      const lockedUser = await client.query(
        "SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE",
        [user.id]
      );
      if (!lockedUser.rowCount || lockedUser.rows[0].status !== "active" || lockedUser.rows[0].account_type === "family_guest" || familyPlan !== (lockedUser.rows[0].account_type === "family_owner")) {
        await client.query("ROLLBACK");
        return json2({ error: "account_unavailable", message: "This account type cannot renew the selected membership. Family memberships must be purchased by the Family owner." }, 409, origin);
      }
      const active = await client.query(
        "SELECT sub.id FROM public.subscriptions sub WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) LIMIT 1",
        [user.id]
      );
      if (active.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "membership_still_active", message: "Your current membership is still active. Use the plan-change flow or renew after its end date." }, 409, origin);
      }
      const pendingResult = await client.query(
        "SELECT pay.id,pay.status,pay.provider_order_id,pay.checkout_url,pay.created_at,pay.amount_cents,sub.id AS subscription_id,sub.plan_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub",
        [user.id]
      );
      if (pendingResult.rows.length > 1) {
        await client.query("ROLLBACK");
        return json2({ error: "duplicate_checkout_conflict", message: "More than one pending checkout exists for this account. Contact support before paying again." }, 409, origin);
      }
      const pending = pendingResult.rows[0] || null;
      if (pending && pending.plan_id !== planId) {
        await client.query("ROLLBACK");
        return json2({ error: "checkout_plan_locked", message: "An existing payment is already associated with a different membership. Complete or resolve it before starting another checkout." }, 409, origin);
      }
      if (pending) {
        const checkoutUrl = stripePaymentLinkMatchesCheckoutUrl(
          pending.checkout_url,
          staticPaymentLink,
          pending.provider_order_id
        ) ? pending.checkout_url : buildStripePaymentLink(staticPaymentLink.url, pending.provider_order_id);
        if (checkoutUrl !== pending.checkout_url) {
          await client.query("UPDATE public.payments SET checkout_url=$2 WHERE id=$1", [pending.id, checkoutUrl]);
        }
        payment = {
          id: pending.id,
          user_id: user.id,
          subscription_id: pending.subscription_id,
          plan_id: pending.plan_id,
          provider: "stripe",
          provider_order_id: pending.provider_order_id,
          checkout_url: checkoutUrl,
          amount_cents: pending.amount_cents
        };
        reused = true;
      } else {
        const subscriptionResult = await client.query(
          "INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,billing_interval,cancel_at_period_end,billing_mode) VALUES($1,$2,'pending_review',$3,'BRL','monthly',FALSE,'manual') RETURNING id",
          [user.id, plan.id, plan.price_cents]
        );
        const subscriptionId = subscriptionResult.rows[0].id;
        const orderId = randomUUID2();
        const checkoutUrl = buildStripePaymentLink(staticPaymentLink.url, orderId);
        const paymentResult = await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,checkout_url,amount_cents,currency,status,due_at) VALUES($1,$2,'stripe',$3,$4,$5,$6,'BRL','pending_review',NULL) RETURNING id,provider_order_id,checkout_url,amount_cents",
          [user.id, subscriptionId, "pending:" + orderId, orderId, checkoutUrl, plan.price_cents]
        );
        payment = {
          ...paymentResult.rows[0],
          user_id: user.id,
          subscription_id: subscriptionId,
          plan_id: plan.id,
          provider: "stripe"
        };
        await client.query(AUDIT_SQL2.renewalCheckoutCreated, [user.id, subscriptionId, plan.id, orderId]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("[hub-api] Stripe renewal persistence failed", error.message);
      return json2({ error: "renewal_record_failed", message: "The renewal order could not be saved. No checkout was opened and no payment should be made." }, 503, origin);
    } finally {
      client.release();
    }
    try {
      await commitDirectoryPayment2(user.id, payment);
    } catch (error) {
      console.error("[hub-api] Stripe renewal routing failed", error.message);
      return json2({ error: "payment_routing_unavailable", message: "The renewal order was saved, but account routing could not be completed. Retry before paying." }, 503, origin);
    }
    return json2({
      ok: true,
      status: "awaiting_payment",
      existingCheckout: reused,
      orderReference: payment.provider_order_id,
      checkoutUrl: payment.checkout_url,
      amountCents: payment.amount_cents,
      currency: "BRL",
      accessDays: 30,
      renewal: "manual"
    }, reused ? 200 : 201, origin);
  };
}

// modules/commercial-operations.mjs
import { createHash as createHash3 } from "node:crypto";

// modules/commercial-rules.mjs
var DEFAULT_BILLING_HOUR = 12;
function validTimeZone(value) {
  if (typeof value !== "string" || value.length < 3 || value.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(/* @__PURE__ */ new Date());
    return true;
  } catch {
    return false;
  }
}
function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]));
}
function zonedLocalToUtc(parts, timeZone) {
  const wanted = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  let candidate = wanted;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const actual = zonedParts(new Date(candidate), timeZone);
    const represented = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const delta = wanted - represented;
    if (delta === 0) return new Date(candidate).toISOString();
    candidate += delta;
  }
  throw new RangeError("The selected billing date could not be resolved in the selected time zone.");
}
function calculatePlanChangeAmounts(monthlyPriceCents) {
  const price = Number(monthlyPriceCents);
  if (!Number.isSafeInteger(price) || price < 1) throw new RangeError("The destination plan must have a positive integer price in cents.");
  const fee = Math.round(price * 0.5);
  return { monthlyPriceCents: price, feeAmountCents: fee, initialTotalCents: price + fee };
}
function calculateFirstRecurringDate(paidAt, billingDay, timeZone) {
  const paid = paidAt instanceof Date ? paidAt : new Date(paidAt);
  const day = Number(billingDay);
  if (!Number.isFinite(paid.getTime())) throw new RangeError("A valid payment confirmation date is required.");
  if (!Number.isInteger(day) || day < 1 || day > 31) throw new RangeError("Billing day must be an integer from 1 to 31.");
  if (!validTimeZone(timeZone)) throw new RangeError("A valid IANA time zone is required.");
  const local = zonedParts(paid, timeZone);
  const absoluteMonth = local.year * 12 + local.month - 1 + 2;
  const year = Math.floor(absoluteMonth / 12);
  const monthIndex = absoluteMonth % 12;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return zonedLocalToUtc({
    year,
    month: monthIndex + 1,
    day: Math.min(day, lastDay),
    hour: DEFAULT_BILLING_HOUR,
    minute: 0,
    second: 0
  }, timeZone);
}
function progressiveOccurrenceAction(number) {
  const n = Math.max(1, Math.trunc(Number(number) || 1));
  if (n <= 3) return { kind: "warning", level: n };
  return { kind: "penalty", level: 4 };
}

// modules/commercial-operations.mjs
var UUID3 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var SITE = "https://southstabr.github.io";
var STRIPE = "https://api.stripe.com/v1";
var POLICY_VERSION = "simultaneous-use-review-v1";
var hash = (value) => createHash3("sha256").update(String(value)).digest("hex");
function createCommercialHandlers(deps) {
  const {
    pool: pool2,
    directoryPool: directoryPool2,
    identity: identity2,
    adminIdentity = identity2,
    bodyOf: bodyOf2,
    json: json2,
    randomUUID: randomUUID2,
    currentShardId: currentShardId2,
    STRIPE_SECRET_KEY: STRIPE_SECRET_KEY2 = "",
    stripeFetch = globalThis.fetch,
    commitDirectoryPayment: commitDirectoryPayment2,
    accountPools: accountPools2 = null
  } = deps;
  const stripeReady = () => /^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY2) && typeof stripeFetch === "function";
  async function signedIn(req, origin) {
    const user = await identity2(req);
    return user || { response: json2({ error: "unauthorized", message: "Sign in to manage your membership." }, 401, origin) };
  }
  async function admin(req, origin) {
    const user = await adminIdentity(req);
    return user && user.role === "admin" ? user : { response: json2({ error: "admin_unauthorized", message: "A verified Southstabr Control owner session is required." }, 401, origin) };
  }
  async function recordCommercialAudit(client, actorUserId, eventType, entityType, entityId, details) {
    await client.query(
      "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,$2,$3,$4,$5::jsonb)",
      [actorUserId || null, eventType, entityType, entityId || null, JSON.stringify(details || {})]
    );
  }
  async function stripeCheckout(orderId, cents, currency, title, description, metadata, key) {
    if (!stripeReady()) throw Object.assign(new Error("Stripe API credentials are not configured."), { code: "stripe_not_configured" });
    if (!Number.isSafeInteger(Number(cents)) || Number(cents) < 100 || !/^[A-Z]{3}$/.test(currency)) throw Object.assign(new Error("Invalid server-side price."), { code: "invalid_amount" });
    const p = new URLSearchParams();
    p.set("mode", "payment");
    p.set("client_reference_id", orderId);
    p.set("line_items[0][quantity]", "1");
    p.set("line_items[0][price_data][currency]", currency.toLowerCase());
    p.set("line_items[0][price_data][unit_amount]", String(cents));
    p.set("line_items[0][price_data][product_data][name]", String(title).slice(0, 120));
    if (description) p.set("line_items[0][price_data][product_data][description]", String(description).slice(0, 450));
    p.set("success_url", SITE + "/dashboard/?billing=success&order=" + encodeURIComponent(orderId));
    p.set("cancel_url", SITE + "/dashboard/?billing=cancelled&order=" + encodeURIComponent(orderId));
    for (const [k, v2] of Object.entries(metadata || {})) {
      if (v2 === null || v2 === void 0) continue;
      p.set("metadata[" + k + "]", String(v2).slice(0, 500));
      p.set("payment_intent_data[metadata][" + k + "]", String(v2).slice(0, 500));
    }
    p.set("metadata[source]", "southstabr_core");
    p.set("payment_intent_data[metadata][source]", "southstabr_core");
    const response = await stripeFetch(STRIPE + "/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + STRIPE_SECRET_KEY2, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": key },
      body: p.toString()
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || typeof data.id !== "string" || !data.id.startsWith("cs_") || typeof data.url !== "string" || !data.url.startsWith("https://checkout.stripe.com/")) {
      throw Object.assign(new Error(data?.error?.message || "Stripe checkout could not be created."), { code: "stripe_checkout_failed" });
    }
    return data;
  }
  async function routeCharge(charge, shardId = currentShardId2()) {
    const mapped = await directoryPool2.query(
      "INSERT INTO public.account_charge_directory(provider,provider_order_id,charge_id,user_id,shard_id) VALUES('stripe',$1,$2,$3,$4) ON CONFLICT(provider,provider_order_id) DO UPDATE SET updated_at=NOW() WHERE public.account_charge_directory.charge_id=EXCLUDED.charge_id AND public.account_charge_directory.user_id=EXCLUDED.user_id AND public.account_charge_directory.shard_id=EXCLUDED.shard_id RETURNING charge_id",
      [charge.provider_order_id, charge.id, charge.owner_user_id, shardId]
    );
    if (!mapped.rowCount) throw new Error("Charge routing conflict.");
  }
  async function createChargeCheckout(charge, extra = {}, chargePool = pool2, shardId = currentShardId2()) {
    await routeCharge(charge, shardId);
    const checkoutAmountCents = Number(extra.checkoutAmountCents || charge.amount_cents);
    const checkoutAttempt = Math.max(1, Number(extra.checkoutAttempt || charge.metadata?.checkoutAttempt || 1));
    const checkoutMetadata = { charge_id: charge.id, charge_type: charge.charge_type, owner_user_id: charge.owner_user_id, ...extra, checkout_attempt: checkoutAttempt };
    const session = await stripeCheckout(
      charge.provider_order_id,
      checkoutAmountCents,
      String(charge.currency || "BRL").trim(),
      charge.charge_type === "plan_change_fee" ? "Southstabr plan change payment" : "Southstabr account charge",
      charge.charge_type === "penalty" ? "A charge following an administrator-reviewed account occurrence." : charge.charge_type === "plan_change_fee" ? "Destination plan initial payment plus the 50% plan-change fee." : "A separately disclosed account operation charge.",
      checkoutMetadata,
      "southstabr-charge-" + charge.id + "-" + checkoutAttempt
    );
    const persisted = await chargePool.query(
      "UPDATE public.account_charges SET status='awaiting_payment',checkout_session_id=$2,checkout_url=$3,provider_customer_id=$4,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment')",
      [charge.id, session.id, session.url, typeof session.customer === "string" ? session.customer : null]
    );
    if (!persisted.rowCount) {
      const current = await chargePool.query("SELECT status,checkout_session_id FROM public.account_charges WHERE id=$1", [charge.id]);
      const webhookAlreadySettled = current.rows[0]?.status === "paid" && current.rows[0]?.checkout_session_id === session.id;
      if (!webhookAlreadySettled) throw Object.assign(new Error("The Checkout Session was created but its charge record could not be updated."), { code: "charge_persistence_failed" });
    }
    return session;
  }
  async function overview(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    const ownerRes = await pool2.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [user.id]);
    const owner = ownerRes.rows[0]?.owner_user_id || user.id;
    const [plans2, subs, payments, charges, warnings, signals, changes, restrictions, contests, occurrences] = await Promise.all([
      pool2.query("SELECT id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order,billing_mode,stripe_recurring_price_id,ARRAY(SELECT system.code FROM public.plan_area_entitlements pae JOIN public.systems system ON system.id=pae.system_id AND system.access_key=pae.access_key WHERE pae.plan_id=public.plans.id AND pae.enabled=TRUE AND system.is_active=TRUE ORDER BY system.code) AS system_codes,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',system.code,'name',system.name,'access_key',pae.access_key,'entitlements',pae.entitlements) ORDER BY system.code) FROM public.plan_area_entitlements pae JOIN public.systems system ON system.id=pae.system_id AND system.access_key=pae.access_key WHERE pae.plan_id=public.plans.id AND pae.enabled=TRUE AND system.is_active=TRUE),'[]'::jsonb) AS area_entitlements FROM public.plans WHERE is_active=TRUE OR $1='admin' ORDER BY sort_order,billing_interval", [user.role]),
      pool2.query("SELECT s.id,s.plan_id,s.status,s.price_cents,s.currency,s.current_period_start,s.current_period_end,s.cancel_at_period_end,s.billing_day,s.billing_timezone,s.next_billing_at,s.billing_mode,s.provider_subscription_id,p.code AS plan_code,p.name AS plan_name,p.price_cents AS listed_price_cents,p.billing_interval FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.user_id=$1 ORDER BY s.created_at DESC LIMIT 1", [owner]),
      pool2.query("SELECT id,status,amount_cents,currency,provider,paid_at,payment_confirmed_at,due_at,created_at,provider_order_id,provider_invoice_id,provider_receipt_url FROM public.payments WHERE user_id=$1 ORDER BY COALESCE(payment_confirmed_at,paid_at,created_at) DESC LIMIT 20", [owner]),
      pool2.query("SELECT id,charge_type,status,amount_cents,currency,checkout_url,checkout_session_id,due_at,created_at,paid_at,metadata FROM public.account_charges WHERE owner_user_id=$1 ORDER BY created_at DESC LIMIT 20", [owner]),
      pool2.query("SELECT w.id,w.warning_level,w.policy_version,w.state,w.issued_at,w.acknowledged_at,o.occurrence_number,o.status AS occurrence_status,o.detected_at FROM public.account_warnings w JOIN public.account_occurrences o ON o.id=w.occurrence_id WHERE w.owner_user_id=$1 ORDER BY w.issued_at DESC LIMIT 20", [owner]),
      pool2.query("SELECT id,event_type,review_status,signal_count,last_seen_at,created_at,context FROM public.account_session_events WHERE owner_user_id=$1 AND event_type IN ('concurrent_write_detected','concurrent_use_detected') ORDER BY last_seen_at DESC LIMIT 20", [owner]),
      pool2.query("SELECT r.id,r.status,r.fee_amount_cents,r.fee_currency,r.initial_plan_amount_cents,r.initial_total_amount_cents,r.billing_day,r.billing_timezone,r.first_recurring_at,r.created_at,r.completed_at,p.name AS requested_plan_name FROM public.plan_change_requests r JOIN public.plans p ON p.id=r.requested_plan_id WHERE r.user_id=$1 ORDER BY r.created_at DESC LIMIT 10", [owner]),
      pool2.query("SELECT id,restriction_type,source_occurrence_id,state,applied_at,expires_at FROM public.account_access_restrictions WHERE owner_user_id=$1 ORDER BY applied_at DESC LIMIT 20", [owner]),
      pool2.query("SELECT id,occurrence_id,reason,status,resolution_note,submitted_at,reviewed_at FROM public.account_occurrence_contests WHERE owner_user_id=$1 ORDER BY submitted_at DESC LIMIT 20", [owner]),
      pool2.query("SELECT id,occurrence_number,status,detected_at,resolved_at,review_note FROM public.account_occurrences WHERE owner_user_id=$1 ORDER BY detected_at DESC LIMIT 20", [owner])
    ]);
    return json2({
      ok: true,
      account: { userId: user.id, ownerUserId: owner, role: user.role },
      catalogue: plans2.rows,
      subscription: subs.rows[0] || null,
      payments: payments.rows,
      charges: charges.rows,
      warnings: warnings.rows,
      restrictions: restrictions.rows,
      contests: contests.rows,
      occurrences: occurrences.rows,
      concurrencySignals: signals.rows.map((x2) => ({
        id: x2.id,
        state: x2.review_status,
        lastSeenAt: x2.last_seen_at,
        createdAt: x2.created_at,
        signalCount: Number(x2.signal_count || 1),
        deviceCount: Number(x2.context?.deviceCount || 0),
        description: "Concurrent sessions are a review signal, not proof of profile sharing."
      })),
      planChanges: changes.rows,
      stripeCheckoutAvailable: stripeReady(),
      systemCatalog: (await pool2.query("SELECT code,name,description,access_key,area_metadata,entitlement_template FROM public.systems WHERE is_active=TRUE ORDER BY name")).rows,
      areaCatalog: (await directoryPool2.query("SELECT access_key,system_code,display_name,description,metadata,operational_state,status_message,reason_code,retry_after,access_policy,state_changed_at FROM public.area_access_registry ORDER BY display_name")).rows,
      areaCapacityPolicies: user.role === "admin" ? (await directoryPool2.query("SELECT scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,last_triggered_at,last_recovered_at,updated_at FROM public.area_capacity_policies ORDER BY scope_key")).rows : [],
      adminQueue: user.role === "admin" && accountPools2 ? {
        signals: (await Promise.all(Object.entries(accountPools2).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT e.id,e.owner_user_id,e.user_id,e.session_id,e.review_status,e.signal_count,e.last_seen_at,e.created_at,e.context,COALESCE(u.username,'Account') AS account_username FROM public.account_session_events e LEFT JOIN public.users u ON u.id=e.owner_user_id WHERE e.event_type='concurrent_write_detected' AND e.review_status='pending' ORDER BY e.last_seen_at DESC LIMIT 100"
          );
          return result.rows.map((row) => ({
            ...row,
            shardId,
            signalCount: Number(row.signal_count || 1),
            deviceCount: Number(row.context?.deviceCount || 0),
            description: "Concurrent sessions are a review signal, not proof of profile sharing."
          }));
        }))).flat().sort((a2, b2) => new Date(b2.last_seen_at) - new Date(a2.last_seen_at)).slice(0, 200),
        penaltyReviews: (await Promise.all(Object.entries(accountPools2).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT o.id,o.owner_user_id,o.occurrence_number,o.status,o.detected_at,o.review_note,COALESCE(u.username,'Account') AS account_username,c.id AS charge_id,c.status AS charge_status,c.checkout_url FROM public.account_occurrences o LEFT JOIN public.users u ON u.id=o.owner_user_id LEFT JOIN LATERAL (SELECT id,status,checkout_url FROM public.account_charges WHERE related_occurrence_id=o.id AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1) c ON TRUE WHERE o.occurrence_type='simultaneous_profile_use' AND o.status='penalty_pending' ORDER BY o.detected_at DESC LIMIT 100"
          );
          return result.rows.map((row) => ({ ...row, shardId }));
        }))).flat().sort((a2, b2) => new Date(b2.detected_at) - new Date(a2.detected_at)).slice(0, 200),
        contestReviews: (await Promise.all(Object.entries(accountPools2).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT c.id,c.occurrence_id,c.owner_user_id,c.reason,c.submitted_at,o.occurrence_number,o.status AS occurrence_status,COALESCE(u.username,'Account') AS account_username FROM public.account_occurrence_contests c JOIN public.account_occurrences o ON o.id=c.occurrence_id LEFT JOIN public.users u ON u.id=c.owner_user_id WHERE c.status='pending' ORDER BY c.submitted_at DESC LIMIT 100"
          );
          return result.rows.map((row) => ({ ...row, shardId }));
        }))).flat().sort((a2, b2) => new Date(b2.submitted_at) - new Date(a2.submitted_at)).slice(0, 200),
        policies: (await Promise.all(Object.entries(accountPools2).map(async ([shardId, shardPool]) => {
          const result = await shardPool.query(
            "SELECT id,policy_code,version,amount_cents,currency,enabled,policy_document_url,published_at,effective_at FROM public.commercial_policies ORDER BY policy_code,created_at DESC"
          );
          return result.rows.map((row) => ({ ...row, shardId }));
        }))).flat()
      } : null
    }, 200, origin);
  }
  async function createPlanCheckout(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    if (!stripeReady()) return json2({ error: "stripe_not_configured", message: "Secure checkout is unavailable. No payment has been started." }, 503, origin);
    const body = await bodyOf2(req);
    let planId = typeof body.planId === "string" ? body.planId : "";
    if (!planId) {
      const prev = await pool2.query("SELECT plan_id FROM public.subscriptions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1", [user.id]);
      planId = prev.rows[0]?.plan_id || (await pool2.query("SELECT id FROM public.plans WHERE code='essential-monthly' AND is_active=TRUE AND is_purchasable=TRUE LIMIT 1")).rows[0]?.id || "";
    }
    if (!UUID3.test(planId)) return json2({ error: "invalid_plan", message: "Choose an available plan." }, 400, origin);
    const planRes = await pool2.query("SELECT id,code,name,price_cents,currency,is_active,is_purchasable FROM public.plans WHERE id=$1 LIMIT 1", [planId]);
    const plan = planRes.rows[0];
    if (!plan || !plan.is_active || !plan.is_purchasable || plan.currency !== "BRL" || !Number.isSafeInteger(Number(plan.price_cents))) return json2({ error: "plan_unavailable", message: "This plan is not approved for purchase." }, 409, origin);
    const client = await pool2.connect();
    let payment;
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE", [user.id]);
      if (!locked.rowCount || locked.rows[0].status !== "active" || locked.rows[0].account_type === "family_guest") {
        await client.query("ROLLBACK");
        return json2({ error: "account_unavailable", message: "This account cannot buy an individual membership." }, 409, origin);
      }
      const active = await client.query("SELECT id FROM public.subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>NOW() AND public.subscription_has_valid_entitlement(id) LIMIT 1", [user.id]);
      if (active.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "membership_still_active", message: "Use the plan-change flow while your current membership is active." }, 409, origin);
      }
      const pending = await client.query("SELECT pay.id,pay.provider_order_id,pay.provider_payment_id,pay.checkout_url,pay.amount_cents,pay.currency,sub.id AS subscription_id,sub.plan_id FROM public.payments pay JOIN public.subscriptions sub ON sub.id=pay.subscription_id WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review' ORDER BY pay.created_at DESC LIMIT 2 FOR UPDATE OF pay,sub", [user.id]);
      if (pending.rows.length > 1 || pending.rows[0] && pending.rows[0].plan_id !== plan.id) {
        await client.query("ROLLBACK");
        return json2({ error: "checkout_conflict", message: "Resolve the pending checkout before changing plans." }, 409, origin);
      }
      if (pending.rows[0]) payment = { ...pending.rows[0], user_id: user.id, plan_id: plan.id, plan_name: plan.name };
      else {
        const sub = await client.query("INSERT INTO public.subscriptions(user_id,plan_id,status,price_cents,currency,cancel_at_period_end) VALUES($1,$2,'pending_review',$3,$4,FALSE) RETURNING id", [user.id, plan.id, plan.price_cents, plan.currency]);
        const order = randomUUID2();
        const saved = await client.query("INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,provider_order_id,amount_cents,currency,status) VALUES($1,$2,'stripe',$3,$4,$5,$6,'pending_review') RETURNING id,user_id,subscription_id,provider_order_id,amount_cents,currency", [user.id, sub.rows[0].id, "pending:" + order, order, plan.price_cents, plan.currency]);
        payment = { ...saved.rows[0], plan_id: plan.id, plan_name: plan.name };
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Commercial checkout persistence failed", error.message);
      return json2({ error: "checkout_record_failed", message: "The order could not be saved; no payment was started." }, 503, origin);
    } finally {
      client.release();
    }
    try {
      let session;
      if (payment.provider_payment_id?.startsWith("cs_") && payment.checkout_url?.startsWith("https://checkout.stripe.com/")) session = { id: payment.provider_payment_id, url: payment.checkout_url };
      else {
        session = await stripeCheckout(
          payment.provider_order_id,
          Number(payment.amount_cents),
          payment.currency,
          "Southstabr " + payment.plan_name + " membership",
          "One-time payment for 30 days. Manual renewal; no automatic debit.",
          { payment_id: payment.id, user_id: user.id, plan_id: payment.plan_id, billing_model: "one_time_30_days" },
          "southstabr-membership-" + payment.id
        );
        await pool2.query("UPDATE public.payments SET provider_payment_id=$2,checkout_url=$3,checkout_attempted_at=NOW() WHERE id=$1 AND status='pending_review'", [payment.id, session.id, session.url]);
      }
      if (typeof commitDirectoryPayment2 !== "function") throw new Error("Directory payment mapping is not configured.");
      await commitDirectoryPayment2(user.id, { id: payment.id, subscription_id: payment.subscription_id, provider: "stripe", provider_order_id: payment.provider_order_id });
      return json2({ ok: true, status: "awaiting_payment", orderReference: payment.provider_order_id, checkoutUrl: session.url, amountCents: Number(payment.amount_cents), currency: payment.currency, accessDays: 30, renewal: "manual" }, 201, origin);
    } catch (error) {
      await pool2.query("UPDATE public.payments SET checkout_url=NULL WHERE id=$1 AND status='pending_review'", [payment.id]).catch(() => {
      });
      return json2({ error: error.code || "stripe_checkout_failed", message: "Secure checkout could not be created. No payment URL was issued." }, error.code === "stripe_not_configured" ? 503 : 502, origin);
    }
  }
  async function previewPlanChange(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), planId = typeof body.planId === "string" ? body.planId : "";
    const billingDay = Number(body.billingDay), billingTimezone = typeof body.billingTimezone === "string" ? body.billingTimezone : "";
    if (!UUID3.test(planId)) return json2({ error: "invalid_plan", message: "Choose a valid destination plan." }, 400, origin);
    if (!Number.isInteger(billingDay) || billingDay < 1 || billingDay > 31 || !validTimeZone(billingTimezone))
      return json2({ error: "invalid_billing_schedule", message: "Choose a billing day from 1 to 31 and a valid time zone." }, 400, origin);
    const policyResult = await pool2.query("SELECT id,version,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='plan_change_fee' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1");
    const policy = policyResult.rows[0];
    if (!policy || !policy.policy_document_url) return json2({ error: "fee_policy_unavailable", message: "No legally approved and effective plan-change policy is published. No payment or plan change was created." }, 409, origin);
    const targetResult = await pool2.query("SELECT id,name,price_cents,currency,is_active,is_purchasable,billing_interval FROM public.plans WHERE id=$1 LIMIT 1", [planId]);
    const target = targetResult.rows[0];
    if (!target || !target.is_active || !target.is_purchasable || target.currency !== policy.currency || target.billing_interval !== "monthly")
      return json2({ error: "plan_unavailable", message: "The requested monthly plan is unavailable." }, 409, origin);
    const active = await pool2.query("SELECT s.id,s.plan_id,s.status,s.current_period_end FROM public.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1", [user.id]);
    if (!active.rowCount) return json2({ error: "active_membership_required", message: "An active membership is required to change plans." }, 409, origin);
    if (active.rows[0].plan_id === planId) return json2({ error: "same_plan", message: "This is already the active plan." }, 409, origin);
    const cooldown = await pool2.query("SELECT completed_at + INTERVAL '5 months' AS eligible_at FROM public.plan_change_requests WHERE user_id=$1 AND status='completed' AND completed_at>NOW()-INTERVAL '5 months' ORDER BY completed_at DESC LIMIT 1", [user.id]);
    if (cooldown.rowCount) return json2({ error: "plan_change_cooldown_active", eligibleAt: cooldown.rows[0].eligible_at, message: "Another confirmed plan change is available only after five months." }, 409, origin);
    const pending = await pool2.query("SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment') LIMIT 1", [user.id]);
    if (pending.rowCount) return json2({ error: "plan_change_pending", message: "Resolve the existing plan-change request first." }, 409, origin);
    let amounts;
    try {
      amounts = calculatePlanChangeAmounts(target.price_cents);
    } catch {
      return json2({ error: "invalid_destination_price", message: "The destination plan has no valid monthly price." }, 409, origin);
    }
    let firstRecurringAt;
    try {
      firstRecurringAt = calculateFirstRecurringDate(/* @__PURE__ */ new Date(), billingDay, billingTimezone);
    } catch {
      return json2({ error: "invalid_billing_schedule", message: "The next billing date could not be calculated." }, 400, origin);
    }
    return json2({
      ok: true,
      preview: true,
      requestedPlan: { id: target.id, name: target.name, currency: target.currency, monthlyPriceCents: amounts.monthlyPriceCents },
      feeAmountCents: amounts.feeAmountCents,
      initialTotalCents: amounts.initialTotalCents,
      billingDay,
      billingTimezone,
      firstRecurringAt,
      transitionMonths: 2,
      checkoutAvailable: stripeReady(),
      policyVersion: policy.version,
      policyDocumentUrl: policy.policy_document_url
    }, 200, origin);
  }
  async function changePlan(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    if (!stripeReady()) return json2({ error: "stripe_not_configured", message: "Plan changes are unavailable until the server Stripe API key is configured." }, 503, origin);
    const body = await bodyOf2(req), planId = typeof body.planId === "string" ? body.planId : "";
    const billingDay = Number(body.billingDay), billingTimezone = typeof body.billingTimezone === "string" ? body.billingTimezone : "";
    if (!UUID3.test(planId)) return json2({ error: "invalid_plan", message: "Choose a valid plan." }, 400, origin);
    if (!Number.isInteger(billingDay) || billingDay < 1 || billingDay > 31 || !validTimeZone(billingTimezone))
      return json2({ error: "invalid_billing_schedule", message: "Choose a billing day from 1 to 31 and a valid device time zone." }, 400, origin);
    const policyRes = await pool2.query("SELECT id,version,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='plan_change_fee' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1");
    const policy = policyRes.rows[0];
    if (!policy || !policy.policy_document_url) return json2({ error: "fee_policy_unavailable", message: "No legally approved and effective plan-change policy is published. No charge or plan change was created." }, 409, origin);
    const p = await pool2.query("SELECT id,name,price_cents,currency,is_active,is_purchasable,billing_interval FROM public.plans WHERE id=$1 LIMIT 1", [planId]);
    const target = p.rows[0];
    if (!target || !target.is_active || !target.is_purchasable || target.currency !== policy.currency || target.billing_interval !== "monthly")
      return json2({ error: "plan_unavailable", message: "The requested monthly plan is unavailable." }, 409, origin);
    let amounts;
    try {
      amounts = calculatePlanChangeAmounts(target.price_cents);
    } catch {
      return json2({ error: "invalid_destination_price", message: "The destination plan has no valid monthly price." }, 409, origin);
    }
    const previewFirstRecurringAt = calculateFirstRecurringDate(/* @__PURE__ */ new Date(), billingDay, billingTimezone);
    const client = await pool2.connect();
    let request, charge;
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT id,status,account_type FROM public.users WHERE id=$1 FOR UPDATE", [user.id]);
      if (!locked.rowCount || locked.rows[0].status !== "active" || locked.rows[0].account_type === "family_guest") {
        await client.query("ROLLBACK");
        return json2({ error: "account_unavailable", message: "This account cannot change its plan." }, 409, origin);
      }
      const active = await client.query("SELECT s.id,s.plan_id FROM public.subscriptions s WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1 FOR UPDATE", [user.id]);
      if (!active.rowCount || active.rows[0].plan_id === planId) {
        await client.query("ROLLBACK");
        return json2({ error: active.rowCount ? "same_plan" : "active_membership_required", message: active.rowCount ? "This is already the active plan." : "An active membership is required." }, 409, origin);
      }
      const cooldown = await client.query("SELECT completed_at + INTERVAL '5 months' AS eligible_at FROM public.plan_change_requests WHERE user_id=$1 AND status='completed' AND completed_at>NOW()-INTERVAL '5 months' ORDER BY completed_at DESC LIMIT 1", [user.id]);
      if (cooldown.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "plan_change_cooldown_active", eligibleAt: cooldown.rows[0].eligible_at, message: "A confirmed plan change can only be followed by another change after five months." }, 409, origin);
      }
      const pending = await client.query("SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment') LIMIT 1 FOR UPDATE", [user.id]);
      if (pending.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "plan_change_pending", message: "Resolve the existing plan-change request first." }, 409, origin);
      }
      const savedReq = await client.query(
        "INSERT INTO public.plan_change_requests(user_id,current_subscription_id,requested_plan_id,fee_amount_cents,fee_currency,status,policy_id,billing_day,billing_timezone,initial_plan_amount_cents,initial_total_amount_cents,first_recurring_at) VALUES($1,$2,$3,$4,$5,'awaiting_payment',$6,$7,$8,$9,$10,$11) RETURNING id",
        [user.id, active.rows[0].id, planId, amounts.feeAmountCents, target.currency, policy.id, billingDay, billingTimezone, amounts.monthlyPriceCents, amounts.initialTotalCents, previewFirstRecurringAt]
      );
      const order = randomUUID2();
      const chargeMetadata = {
        planChangeRequestId: savedReq.rows[0].id,
        currentPlanId: active.rows[0].plan_id,
        requestedPlanId: planId,
        requestedPlanName: target.name,
        policyId: policy.id,
        policyVersion: policy.version,
        policyDocumentUrl: policy.policy_document_url,
        initialPlanAmountCents: amounts.monthlyPriceCents,
        feeAmountCents: amounts.feeAmountCents,
        checkoutTotalAmountCents: amounts.initialTotalCents,
        billingDay,
        billingTimezone,
        previewFirstRecurringAt
      };
      const savedCharge = await client.query(
        "INSERT INTO public.account_charges(owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,metadata) VALUES($1,'plan_change_fee','draft','stripe',$2,$3,$4,$5,$6::jsonb) RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,metadata",
        [user.id, order, "plan-change:" + savedReq.rows[0].id, amounts.initialTotalCents, target.currency, JSON.stringify(chargeMetadata)]
      );
      charge = savedCharge.rows[0];
      request = { id: savedReq.rows[0].id, targetPlanName: target.name };
      await client.query("UPDATE public.plan_change_requests SET charge_id=$2 WHERE id=$1", [request.id, charge.id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Plan-change request failed", error.message);
      return json2({ error: "plan_change_record_failed", message: "The request could not be saved. No payment was started." }, 503, origin);
    } finally {
      client.release();
    }
    try {
      const session = await createChargeCheckout(charge, {
        plan_change_request_id: request.id,
        target_plan_id: planId,
        checkoutAmountCents: amounts.initialTotalCents,
        initial_plan_amount_cents: amounts.monthlyPriceCents,
        change_fee_amount_cents: amounts.feeAmountCents
      });
      return json2({
        ok: true,
        status: "awaiting_payment",
        requestId: request.id,
        checkoutUrl: session.url,
        feeAmountCents: amounts.feeAmountCents,
        initialPlanAmountCents: amounts.monthlyPriceCents,
        totalAmountCents: amounts.initialTotalCents,
        currency: target.currency,
        requestedPlan: request.targetPlanName,
        billingDay,
        billingTimezone,
        previewFirstRecurringAt
      }, 201, origin);
    } catch (error) {
      await pool2.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'", [charge.id]).catch(() => {
      });
      await pool2.query("UPDATE public.plan_change_requests SET status='requested',updated_at=NOW() WHERE id=$1 AND status='awaiting_payment'", [request.id]).catch(() => {
      });
      return json2({ error: error.code || "stripe_checkout_failed", message: "The plan remains unchanged because its fee checkout failed." }, 502, origin);
    }
  }
  async function cancelPlanChange(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), requestId = typeof body.requestId === "string" ? body.requestId : "";
    if (!UUID3.test(requestId)) return json2({ error: "invalid_request" }, 400, origin);
    const client = await pool2.connect();
    let sessionId = null, requestStatus = null;
    try {
      await client.query("BEGIN");
      const locked = await client.query(
        "SELECT r.id,r.status,r.charge_id,c.status AS charge_status,c.checkout_session_id FROM public.plan_change_requests r LEFT JOIN public.account_charges c ON c.id=r.charge_id AND c.owner_user_id=r.user_id WHERE r.id=$1 AND r.user_id=$2 FOR UPDATE OF r,c",
        [requestId, user.id]
      );
      const row = locked.rows[0];
      if (!row || !["requested", "awaiting_confirmation", "awaiting_payment"].includes(row.status)) {
        await client.query("ROLLBACK");
        return json2({ error: "plan_change_not_cancellable", message: "Only an unpaid, pending plan-change request can be cancelled. A confirmed change remains in effect." }, 409, origin);
      }
      if (row.charge_status === "paid") {
        await client.query("ROLLBACK");
        return json2({ error: "plan_change_payment_already_received", message: "The payment has already been received. The request cannot be cancelled automatically and requires payment review." }, 409, origin);
      }
      sessionId = row.checkout_session_id || null;
      await client.query("UPDATE public.plan_change_requests SET status='cancelled',updated_at=NOW() WHERE id=$1 AND status IN ('requested','awaiting_confirmation','awaiting_payment')", [requestId]);
      if (row.charge_id) await client.query(
        "UPDATE public.account_charges SET status='cancelled',updated_at=NOW(),metadata=metadata||jsonb_build_object('cancelledByCustomer',true,'cancelledAt',NOW()) WHERE id=$1 AND status IN ('draft','awaiting_payment','failed')",
        [row.charge_id]
      );
      await client.query("COMMIT");
      requestStatus = "cancelled";
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Plan-change cancellation failed", error.message);
      return json2({ error: "plan_change_cancel_failed" }, 503, origin);
    } finally {
      client.release();
    }
    let checkoutExpired = !sessionId;
    if (sessionId && stripeReady()) {
      try {
        const result = await stripeFetch(STRIPE + "/checkout/sessions/" + encodeURIComponent(sessionId) + "/expire", {
          method: "POST",
          headers: { Authorization: "Bearer " + STRIPE_SECRET_KEY2, "Idempotency-Key": "southstabr-plan-change-cancel-" + requestId }
        });
        const payload = await result.json().catch(() => ({}));
        checkoutExpired = result.ok && payload.status === "expired";
      } catch {
      }
    }
    return json2({ ok: true, status: requestStatus, checkoutExpired, message: "The unpaid plan-change request was cancelled. It does not consume the five-month change allowance; the active plan remains unchanged." }, 200, origin);
  }
  async function reviewOccurrence(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), eventId = typeof body.eventId === "string" ? body.eventId : "";
    const targetShardId = typeof body.shardId === "string" ? body.shardId : user.shardId || currentShardId2();
    const targetPool = accountPools2?.[targetShardId] || (targetShardId === currentShardId2() ? pool2 : null);
    const reviewerId = targetShardId === (user.shardId || currentShardId2()) ? user.id : null;
    if (!targetPool) return json2({ error: "invalid_shard", message: "Choose a valid account shard for this review." }, 400, origin);
    const decision = ["confirmed", "dismissed"].includes(body.decision) ? body.decision : "";
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1e3) : "";
    if (!UUID3.test(eventId) || !decision || reason.length < 8) return json2({ error: "invalid_review", message: "A valid write-conflict event, decision and review note of at least eight characters are required." }, 400, origin);
    const client = await targetPool.connect();
    let charge = null, responseBody = null, revokedSession = null, revokedFinanceTokenHashes = [];
    try {
      await client.query("BEGIN");
      const r = await client.query("SELECT id,owner_user_id,user_id,session_id,signal_fingerprint,review_status,context,created_at FROM public.account_session_events WHERE id=$1 AND event_type='concurrent_write_detected' FOR UPDATE", [eventId]);
      const signal = r.rows[0];
      if (!signal || signal.review_status !== "pending") {
        await client.query("ROLLBACK");
        return json2({ error: "signal_not_reviewable", message: "Only a new, unreviewed cross-session write conflict can be confirmed." }, 409, origin);
      }
      if (decision === "dismissed") {
        await client.query("UPDATE public.account_session_events SET review_status='dismissed',review_reason=$2,reviewed_by=$3,reviewed_at=NOW() WHERE id=$1", [eventId, reason, reviewerId]);
        await recordCommercialAudit(client, reviewerId, "commercial_concurrency_signal_dismissed", "account_session_event", eventId, { adminUserId: user.id, adminShardId: currentShardId2(), reason });
        await client.query("COMMIT");
        return json2({ ok: true, decision: "dismissed" }, 200, origin);
      }
      await client.query("SELECT id FROM public.users WHERE id=$1 FOR UPDATE", [signal.owner_user_id]);
      const openContest = await client.query(
        "SELECT c.id FROM public.account_occurrences o JOIN public.account_occurrence_contests c ON c.occurrence_id=o.id WHERE o.owner_user_id=$1 AND o.related_user_id=$2 AND c.status='pending' LIMIT 1",
        [signal.owner_user_id, signal.user_id]
      );
      if (openContest.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "previous_occurrence_under_contest", message: "Resolve the earlier contest before progressing the warning sequence." }, 409, origin);
      }
      const previous = await client.query(
        "SELECT count(*)::int AS total,max(detected_at) AS last_detected_at FROM public.account_occurrences WHERE owner_user_id=$1 AND related_user_id=$2 AND status<>'void'",
        [signal.owner_user_id, signal.user_id]
      );
      const n = Number(previous.rows[0]?.total || 0) + 1, action = progressiveOccurrenceAction(n);
      if (n >= 2) {
        const configResult = await client.query(
          "SELECT stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds,policy_document_url,effective_at FROM public.commercial_enforcement_config WHERE config_key='default' AND effective_at<=NOW() FOR SHARE"
        );
        const config = configResult.rows[0], gap = config?.["stage_" + n + "_gap_seconds"];
        if (!config || !config.policy_document_url || !Number.isSafeInteger(Number(gap)) || Number(gap) <= 0) {
          await client.query("ROLLBACK");
          return json2({ error: "progression_interval_not_approved", message: "The next warning stage remains inactive until its tolerance interval and customer policy are approved and published." }, 409, origin);
        }
        const previousAt = new Date(previous.rows[0].last_detected_at).getTime();
        const detectedAt = new Date(signal.created_at).getTime();
        if (!Number.isFinite(previousAt) || !Number.isFinite(detectedAt) || detectedAt < previousAt + Number(gap) * 1e3) {
          await client.query("ROLLBACK");
          return json2({ error: "progression_interval_not_elapsed", requiredGapSeconds: Number(gap), message: "This is a new signal, but it occurred before the approved tolerance interval had elapsed." }, 409, origin);
        }
      }
      const penaltyPolicyResult = n >= 4 ? await client.query(
        "SELECT id,version,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1 FOR SHARE"
      ) : null;
      const penaltyPolicy = penaltyPolicyResult?.rows[0] || null;
      let penaltyPlan = null;
      if (n >= 4 && penaltyPolicy && stripeReady()) {
        const planResult = await client.query(
          "SELECT s.id,s.price_cents,s.currency,p.name AS plan_name FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1 FOR SHARE OF s",
          [signal.owner_user_id]
        );
        penaltyPlan = planResult.rows[0] || null;
        if (penaltyPlan && penaltyPlan.currency === penaltyPolicy.currency && Number(penaltyPlan.price_cents) > 0) {
          const order = randomUUID2(), chargeId = randomUUID2();
          const saved = await client.query(
            "INSERT INTO public.account_charges(id,owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,related_occurrence_id,metadata) VALUES($1,$2,'penalty','draft','stripe',$3,$4,$5,$6,$7,$8::jsonb) RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,metadata",
            [chargeId, signal.owner_user_id, order, "penalty:" + eventId, penaltyPlan.price_cents, penaltyPlan.currency, null, JSON.stringify({ sourceEventId: eventId, policyId: penaltyPolicy.id, policyVersion: penaltyPolicy.version, policyDocumentUrl: penaltyPolicy.policy_document_url, planId: penaltyPlan.id, planName: penaltyPlan.plan_name, monthlyPlanPriceCents: Number(penaltyPlan.price_cents), occurrenceNumber: 4, reviewReason: reason, checkoutAttempt: 1 })]
          );
          charge = saved.rows[0];
        }
      }
      const occurrenceStatus = n >= 4 ? "penalty_pending" : "warning_issued";
      const occurrence = await client.query(
        "INSERT INTO public.account_occurrences(owner_user_id,related_user_id,occurrence_number,occurrence_type,status,context,source_session_event_id,reviewed_by,review_note,policy_version) VALUES($1,$2,$3,'simultaneous_profile_use',$4,$5::jsonb,$6,$7,$8,$9) RETURNING id,occurrence_number,status,detected_at",
        [signal.owner_user_id, signal.user_id, Math.min(n, 4), occurrenceStatus, JSON.stringify({ ...signal.context, reviewDecision: "confirmed", confidence: "verified_concurrent_database_write", reviewReason: reason, reviewActor: { adminShardId: currentShardId2(), adminUserId: user.id } }), eventId, reviewerId, reason, POLICY_VERSION]
      );
      if (charge) await client.query("UPDATE public.account_charges SET related_occurrence_id=$2,metadata=metadata||jsonb_build_object('occurrenceId',$2) WHERE id=$1", [charge.id, occurrence.rows[0].id]);
      await client.query("UPDATE public.account_session_events SET review_status='confirmed',review_reason=$2,reviewed_by=$3,reviewed_at=NOW() WHERE id=$1", [eventId, reason, reviewerId]);
      if (n <= 3) {
        await client.query(
          "INSERT INTO public.account_warnings(occurrence_id,owner_user_id,warning_level,policy_version,state) VALUES($1,$2,$3,$4,'issued') ON CONFLICT(occurrence_id) DO NOTHING",
          [occurrence.rows[0].id, signal.owner_user_id, n, POLICY_VERSION]
        );
      }
      let temporaryRestriction = null;
      if (n === 2) {
        const restricted = await client.query(
          "INSERT INTO public.account_access_restrictions(owner_user_id,source_occurrence_id,restriction_type,state,applied_at,expires_at) VALUES($1,$2,'temporary_24h','active',NOW(),NOW()+INTERVAL '24 hours') ON CONFLICT(source_occurrence_id,restriction_type) DO NOTHING RETURNING id,applied_at,expires_at",
          [signal.owner_user_id, occurrence.rows[0].id]
        );
        temporaryRestriction = restricted.rows[0] || null;
      }
      if (n === 3) {
        const candidates = [...new Set([signal.session_id, signal.context?.requestingSessionId, signal.context?.activeSessionId].filter((value) => UUID3.test(String(value || ""))))];
        if (candidates.length) {
          const active = await client.query(
            "SELECT id FROM public.sessions WHERE user_id=$1 AND id=ANY($2::uuid[]) AND revoked_at IS NULL AND expires_at>NOW() ORDER BY CASE WHEN id=$3::uuid THEN 0 ELSE 1 END,last_seen_at DESC LIMIT 1 FOR UPDATE",
            [signal.user_id, candidates, signal.session_id || candidates[0]]
          );
          if (active.rowCount) {
            const revoked = await client.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL RETURNING id", [active.rows[0].id, signal.user_id]);
            if (revoked.rowCount) {
              const tokens = await client.query("DELETE FROM public.finance_access_tokens WHERE session_id=$1 RETURNING token_hash", [active.rows[0].id]);
              revokedFinanceTokenHashes = tokens.rows.map((row) => row.token_hash);
              revokedSession = { id: active.rows[0].id };
              await client.query(
                "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,review_status) VALUES($1,$2,$3,'session_revoked',$4::jsonb,'not_applicable')",
                [signal.owner_user_id, signal.user_id, active.rows[0].id, JSON.stringify({ occurrenceId: occurrence.rows[0].id, reason: "third_confirmed_concurrent_write_occurrence", revokedByUserId: user.id, revokedByShardId: currentShardId2() })]
              );
            }
          }
        }
      }
      if (n === 4 && charge) {
        await client.query(
          "INSERT INTO public.account_access_restrictions(owner_user_id,source_occurrence_id,restriction_type,state,applied_at,expires_at) VALUES($1,$2,'penalty_pending','active',NOW(),NULL) ON CONFLICT(source_occurrence_id,restriction_type) DO NOTHING",
          [signal.owner_user_id, occurrence.rows[0].id]
        );
        await client.query(
          "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,review_status) VALUES($1,$2,$3,'penalty_created',$4::jsonb,'not_applicable')",
          [signal.owner_user_id, signal.user_id, signal.session_id, JSON.stringify({ occurrenceId: occurrence.rows[0].id, chargeId: charge.id, amountCents: Number(charge.amount_cents), policyVersion: penaltyPolicy.version })]
        );
      }
      await recordCommercialAudit(client, reviewerId, "commercial_occurrence_confirmed", "account_occurrence", occurrence.rows[0].id, {
        adminUserId: user.id,
        adminShardId: currentShardId2(),
        sourceEventId: eventId,
        stage: n,
        reason,
        temporaryRestrictionApplied: Boolean(temporaryRestriction),
        sessionRevocationRequested: n === 3,
        penaltyChargeCreated: Boolean(charge)
      });
      responseBody = {
        ok: true,
        decision: "confirmed",
        occurrence: occurrence.rows[0],
        stage: n,
        warning: n <= 3 ? { level: n, policyVersion: POLICY_VERSION } : null,
        restriction: temporaryRestriction ? { type: "temporary_24h", expiresAt: temporaryRestriction.expires_at } : n === 4 && charge ? { type: "penalty_pending" } : null,
        sessionTermination: n === 3 ? { terminated: Boolean(revokedSession) } : null,
        penalty: n >= 4 ? { pending: Boolean(charge), chargeCreated: Boolean(charge), policyConfigured: Boolean(penaltyPolicy), checkoutConfigured: stripeReady(), amountCents: charge ? Number(charge.amount_cents) : null } : null
      };
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Concurrency review failed", error.message);
      return json2({ error: "review_failed", message: "The occurrence could not be reviewed safely." }, 503, origin);
    } finally {
      client.release();
    }
    if (revokedSession) {
      try {
        await directoryPool2.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE session_id=$1 AND revoked_at IS NULL", [revokedSession.id]);
        for (const tokenHash of revokedFinanceTokenHashes) await directoryPool2.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1", [tokenHash]);
        responseBody.sessionTermination.directoryPropagated = true;
      } catch (error) {
        responseBody.sessionTermination.directoryPropagated = false;
        console.error("Session revocation directory propagation pending", error.message);
      }
    }
    if (charge) {
      try {
        const session = await createChargeCheckout(charge, { occurrence_id: responseBody.occurrence.id }, targetPool, targetShardId);
        responseBody.penalty.checkoutUrl = session.url;
        responseBody.penalty.amountCents = Number(charge.amount_cents);
        responseBody.penalty.currency = charge.currency;
      } catch (error) {
        await targetPool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'", [charge.id]).catch(() => {
        });
        responseBody.penalty.checkoutError = error.code || "checkout_failed";
      }
    }
    return json2(responseBody, 200, origin);
  }
  async function createPenaltyCheckout(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    if (!stripeReady()) return json2({ error: "stripe_not_configured", message: "The Stripe API key is missing. The confirmed occurrence remains in the review queue; no payment was started." }, 503, origin);
    const body = await bodyOf2(req), occurrenceId = typeof body.occurrenceId === "string" ? body.occurrenceId : "";
    const targetShardId = typeof body.shardId === "string" ? body.shardId : user.shardId || currentShardId2();
    const targetPool = accountPools2?.[targetShardId] || (targetShardId === currentShardId2() ? pool2 : null);
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1e3) : "";
    if (!targetPool || !UUID3.test(occurrenceId) || reason.length < 8) return json2({ error: "invalid_penalty_request", message: "Choose a valid occurrence and shard and enter an issuance note of at least eight characters." }, 400, origin);
    const client = await targetPool.connect();
    let charge = null, existingCheckout = null;
    try {
      await client.query("BEGIN");
      const occurrenceResult = await client.query(
        "SELECT id,owner_user_id,occurrence_number,status,reviewed_by,review_note,context FROM public.account_occurrences WHERE id=$1 AND occurrence_type='simultaneous_profile_use' FOR UPDATE",
        [occurrenceId]
      );
      const occurrence = occurrenceResult.rows[0];
      if (!occurrence || occurrence.status !== "penalty_pending" || !occurrence.reviewed_by && !occurrence.context?.reviewActor?.adminUserId) {
        await client.query("ROLLBACK");
        return json2({ error: "occurrence_not_chargeable", message: "Only an administrator-confirmed occurrence awaiting penalty review can be charged." }, 409, origin);
      }
      const policyResult = await client.query(
        "SELECT id,version,amount_cents,currency,policy_document_url FROM public.commercial_policies WHERE policy_code='simultaneous_use_penalty' AND enabled=TRUE AND published_at IS NOT NULL AND effective_at<=NOW() ORDER BY effective_at DESC LIMIT 1 FOR SHARE"
      );
      const policy = policyResult.rows[0];
      if (!policy || !policy.policy_document_url) {
        await client.query("ROLLBACK");
        return json2({ error: "penalty_policy_unavailable", message: "No approved, effective penalty policy is published on this account shard." }, 409, origin);
      }
      const activePlanResult = await client.query(
        "SELECT s.id,s.plan_id,s.price_cents,s.currency,p.name AS plan_name FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.status='active' AND s.current_period_end>NOW() AND public.subscription_has_valid_entitlement(s.id) ORDER BY s.current_period_end DESC LIMIT 1 FOR SHARE OF s",
        [occurrence.owner_user_id]
      );
      const activePlan = activePlanResult.rows[0];
      if (!activePlan || activePlan.currency !== policy.currency || Number(activePlan.price_cents) < 100) {
        await client.query("ROLLBACK");
        return json2({ error: "active_plan_price_unavailable", message: "The current monthly plan price could not be verified. No penalty was created." }, 409, origin);
      }
      const priorResult = await client.query(
        "SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,checkout_url,checkout_session_id,metadata FROM public.account_charges WHERE related_occurrence_id=$1 AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
        [occurrenceId]
      );
      const prior = priorResult.rows[0];
      if (prior && ["paid", "refunded", "manual_review"].includes(prior.status)) {
        await client.query("ROLLBACK");
        return json2({ error: "penalty_charge_already_resolved", message: "A charge for this occurrence already exists in a non-retryable state." }, 409, origin);
      }
      if (prior && ["draft", "awaiting_payment"].includes(prior.status)) {
        if (Number(prior.amount_cents) !== Number(activePlan.price_cents)) {
          await client.query("ROLLBACK");
          return json2({ error: "penalty_amount_changed", message: "The plan price changed after this penalty was prepared. An administrator must review the amount before retrying." }, 409, origin);
        }
        charge = prior;
      } else if (prior && ["failed", "cancelled"].includes(prior.status)) {
        if (Number(prior.amount_cents) !== Number(prior.metadata?.monthlyPlanPriceCents) || prior.currency !== policy.currency) {
          await client.query("ROLLBACK");
          return json2({ error: "penalty_amount_changed", message: "The original penalty amount or currency could not be verified. An administrator must review the existing charge before retrying." }, 409, origin);
        }
        const oldAttempt = Math.max(1, Number(prior.metadata?.checkoutAttempt || 1));
        const nextAttempt = oldAttempt + (prior.checkout_session_id ? 1 : 0);
        const retry = await client.query(
          "UPDATE public.account_charges SET status='draft',checkout_url=NULL,checkout_session_id=NULL,metadata=metadata||$2::jsonb,updated_at=NOW() WHERE id=$1 AND status IN ('failed','cancelled') RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,checkout_url,checkout_session_id,metadata",
          [prior.id, JSON.stringify({ checkoutAttempt: nextAttempt })]
        );
        charge = retry.rows[0] || null;
        if (!charge) throw Object.assign(new Error("The previous penalty charge is being processed and cannot be retried yet."), { code: "penalty_retry_conflict" });
      } else {
        const order = randomUUID2(), chargeId = randomUUID2();
        const inserted = await client.query(
          "INSERT INTO public.account_charges(id,owner_user_id,charge_type,status,provider,provider_order_id,idempotency_key,amount_cents,currency,related_occurrence_id,metadata) VALUES($1,$2,'penalty','draft','stripe',$3,$4,$5,$6,$7,$8::jsonb) RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,checkout_url",
          [
            chargeId,
            occurrence.owner_user_id,
            order,
            "penalty:" + occurrenceId + ":" + chargeId,
            activePlan.price_cents,
            activePlan.currency,
            occurrenceId,
            JSON.stringify({ occurrenceId, policyId: policy.id, policyVersion: policy.version, policyDocumentUrl: policy.policy_document_url, reviewReason: reason, reviewedBy: user.id, issuedBy: user.id, monthlyPlanPriceCents: Number(activePlan.price_cents), planId: activePlan.plan_id, planName: activePlan.plan_name, checkoutAttempt: 1 })
          ]
        );
        charge = inserted.rows[0];
      }
      await client.query(
        "UPDATE public.account_occurrences SET review_note=left(concat_ws(E'\\n',NULLIF(review_note,''),'Penalty checkout authorised: '||$2),2000) WHERE id=$1",
        [occurrenceId, reason]
      );
      await client.query(
        "INSERT INTO public.account_access_restrictions(owner_user_id,source_occurrence_id,restriction_type,state,applied_at,expires_at) VALUES($1,$2,'penalty_pending','active',NOW(),NULL) ON CONFLICT(source_occurrence_id,restriction_type) DO UPDATE SET state='active',applied_at=NOW(),expires_at=NULL,lifted_at=NULL",
        [occurrence.owner_user_id, occurrenceId]
      );
      await recordCommercialAudit(client, targetShardId === currentShardId2() ? user.id : null, "commercial_penalty_checkout_issued", "account_occurrence", occurrenceId, {
        adminUserId: user.id,
        adminShardId: currentShardId2(),
        chargeId: charge.id,
        amountCents: Number(charge.amount_cents),
        currency: charge.currency,
        reason
      });
      await client.query("COMMIT");
      if (charge.status === "awaiting_payment" && charge.checkout_url) existingCheckout = charge.checkout_url;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Penalty checkout preparation failed", error.message);
      return json2({ error: "penalty_prepare_failed", message: "The penalty could not be prepared. No payment should be made." }, 503, origin);
    } finally {
      client.release();
    }
    if (existingCheckout) {
      return json2({ ok: true, status: "awaiting_payment", checkoutUrl: existingCheckout, reused: true, chargeId: charge.id, amountCents: Number(charge.amount_cents), currency: charge.currency }, 200, origin);
    }
    try {
      const session = await createChargeCheckout(charge, { occurrence_id: occurrenceId, issued_by: user.id }, targetPool, targetShardId);
      return json2({ ok: true, status: "awaiting_payment", checkoutUrl: session.url, chargeId: charge.id, reused: false, amountCents: Number(charge.amount_cents), currency: charge.currency }, 201, origin);
    } catch (error) {
      await targetPool.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'", [charge.id]).catch(() => {
      });
      return json2({ error: error.code || "stripe_checkout_failed", message: "The occurrence remains unresolved because secure payment could not be created." }, 502, origin);
    }
  }
  async function retryPenaltyCheckout(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    if (!stripeReady()) return json2({ error: "stripe_not_configured", message: "Secure penalty checkout is unavailable. No new payment was started." }, 503, origin);
    const body = await bodyOf2(req), chargeId = typeof body.chargeId === "string" ? body.chargeId : "";
    if (!UUID3.test(chargeId)) return json2({ error: "invalid_penalty_charge", message: "Choose a valid penalty charge." }, 400, origin);
    const ownerResult = await pool2.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [user.id]);
    const owner = ownerResult.rows[0]?.owner_user_id || user.id;
    const client = await pool2.connect();
    let charge = null, existingCheckout = null;
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,related_occurrence_id,checkout_url,checkout_session_id,metadata FROM public.account_charges WHERE id=$1 AND owner_user_id=$2 AND charge_type='penalty' FOR UPDATE",
        [chargeId, owner]
      );
      const current = result.rows[0];
      if (!current) {
        await client.query("ROLLBACK");
        return json2({ error: "penalty_charge_not_found", message: "This penalty charge is not available for this account." }, 404, origin);
      }
      const occurrenceResult = await client.query(
        "SELECT id,status FROM public.account_occurrences WHERE id=$1 AND owner_user_id=$2 FOR UPDATE",
        [current.related_occurrence_id, owner]
      );
      if (!occurrenceResult.rowCount || occurrenceResult.rows[0].status !== "penalty_pending") {
        await client.query("ROLLBACK");
        return json2({ error: "penalty_not_pending", message: "This penalty is no longer awaiting payment." }, 409, origin);
      }
      if (!["draft", "awaiting_payment", "failed", "cancelled"].includes(current.status)) {
        await client.query("ROLLBACK");
        return json2({ error: "penalty_not_retryable", message: "This charge is already paid or requires administrator review." }, 409, origin);
      }
      const policyId = typeof current.metadata?.policyId === "string" ? current.metadata.policyId : "";
      const policyResult = await client.query(
        "SELECT id,version,policy_document_url,currency FROM public.commercial_policies WHERE id=$1 AND policy_code='simultaneous_use_penalty' LIMIT 1 FOR SHARE",
        [policyId]
      );
      const policy = policyResult.rows[0];
      if (!policy || !policy.policy_document_url || policy.version !== current.metadata?.policyVersion || policy.policy_document_url !== current.metadata?.policyDocumentUrl || policy.currency !== current.currency || Number(current.amount_cents) < 100 || Number(current.metadata?.monthlyPlanPriceCents) !== Number(current.amount_cents)) {
        await client.query("ROLLBACK");
        return json2({ error: "penalty_policy_unavailable", message: "The approved penalty policy or original monthly amount could not be verified. No payment was started." }, 409, origin);
      }
      if (current.status === "awaiting_payment" && current.checkout_url) {
        charge = current;
        existingCheckout = current.checkout_url;
      } else if (["failed", "cancelled"].includes(current.status)) {
        const previousAttempt = Math.max(1, Number(current.metadata?.checkoutAttempt || 1));
        const nextAttempt = previousAttempt + (current.checkout_session_id ? 1 : 0);
        const updated = await client.query(
          "UPDATE public.account_charges SET status='draft',checkout_url=NULL,checkout_session_id=NULL,metadata=metadata||$2::jsonb,updated_at=NOW() WHERE id=$1 AND status IN ('failed','cancelled') RETURNING id,owner_user_id,charge_type,provider_order_id,amount_cents,currency,status,related_occurrence_id,checkout_url,checkout_session_id,metadata",
          [current.id, JSON.stringify({ checkoutAttempt: nextAttempt })]
        );
        charge = updated.rows[0] || null;
        if (!charge) throw Object.assign(new Error("The penalty charge changed while retrying."), { code: "penalty_retry_conflict" });
      } else {
        charge = current;
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Penalty payment retry preparation failed", error.message);
      return json2({ error: error.code || "penalty_retry_failed", message: "The penalty payment could not be prepared. No new charge was created." }, 503, origin);
    } finally {
      client.release();
    }
    if (existingCheckout) {
      return json2({ ok: true, status: "awaiting_payment", checkoutUrl: existingCheckout, reused: true, chargeId: charge.id, amountCents: Number(charge.amount_cents), currency: charge.currency }, 200, origin);
    }
    try {
      const session = await createChargeCheckout(charge, { occurrence_id: charge.related_occurrence_id, issued_by: user.id }, pool2, currentShardId2());
      return json2({ ok: true, status: "awaiting_payment", checkoutUrl: session.url, reused: false, chargeId: charge.id, amountCents: Number(charge.amount_cents), currency: charge.currency }, 201, origin);
    } catch (error) {
      await pool2.query("UPDATE public.account_charges SET status='failed',updated_at=NOW() WHERE id=$1 AND status='draft'", [charge.id]).catch(() => {
      });
      return json2({ error: error.code || "stripe_checkout_failed", message: "The secure checkout could not be created. The existing penalty remains unresolved." }, 502, origin);
    }
  }
  async function acknowledgeWarning(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), id = typeof body.warningId === "string" ? body.warningId : "";
    if (!UUID3.test(id)) return json2({ error: "invalid_warning" }, 400, origin);
    const r = await pool2.query("UPDATE public.account_warnings w SET state='acknowledged',acknowledged_at=NOW() FROM public.account_memberships m WHERE w.id=$1 AND w.state='issued' AND (w.owner_user_id=$2 OR (m.member_user_id=$2 AND m.owner_user_id=w.owner_user_id AND m.status='active')) RETURNING w.id,w.warning_level,w.state,w.acknowledged_at", [id, user.id]);
    if (!r.rowCount) return json2({ error: "warning_not_available" }, 404, origin);
    return json2({ ok: true, warning: r.rows[0] }, 200, origin);
  }
  async function submitOccurrenceContest(req, origin) {
    const user = await signedIn(req, origin);
    if (user.response) return user.response;
    const membership = await pool2.query("SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [user.id]);
    const accountOwner = membership.rows[0]?.owner_user_id || user.id;
    const body = await bodyOf2(req), occurrenceId = typeof body.occurrenceId === "string" ? body.occurrenceId : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!UUID3.test(occurrenceId) || reason.length < 10 || reason.length > 3e3)
      return json2({ error: "invalid_contest", message: "Choose an occurrence and provide a reason between 10 and 3,000 characters." }, 400, origin);
    const saved = await pool2.query(
      "INSERT INTO public.account_occurrence_contests(occurrence_id,owner_user_id,submitted_by_user_id,reason) SELECT o.id,o.owner_user_id,$3,$4 FROM public.account_occurrences o WHERE o.id=$1 AND o.owner_user_id=$2 AND o.status<>'void' ON CONFLICT DO NOTHING RETURNING id,occurrence_id,status,submitted_at",
      [occurrenceId, accountOwner, user.id, reason]
    );
    if (!saved.rowCount) return json2({ error: "contest_unavailable", message: "This occurrence cannot be contested or already has a pending contest." }, 409, origin);
    return json2({ ok: true, contest: saved.rows[0] }, 201, origin);
  }
  async function reviewContest(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), contestId = typeof body.contestId === "string" ? body.contestId : "";
    const targetShardId = typeof body.shardId === "string" ? body.shardId : currentShardId2();
    const targetPool = accountPools2?.[targetShardId] || (targetShardId === currentShardId2() ? pool2 : null);
    const decision = ["accepted", "rejected"].includes(body.decision) ? body.decision : "";
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 1e3) : "";
    if (!targetPool || !UUID3.test(contestId) || !decision || note.length < 8)
      return json2({ error: "invalid_contest_review", message: "Choose a valid contest and shard and add a review note." }, 400, origin);
    const client = await targetPool.connect();
    try {
      await client.query("BEGIN");
      const saved = await client.query(
        "SELECT c.id,c.occurrence_id,c.owner_user_id,c.status FROM public.account_occurrence_contests c WHERE c.id=$1 FOR UPDATE",
        [contestId]
      );
      const contest = saved.rows[0];
      if (!contest || contest.status !== "pending") {
        await client.query("ROLLBACK");
        return json2({ error: "contest_not_pending" }, 409, origin);
      }
      await client.query(
        "UPDATE public.account_occurrence_contests SET status=$2,resolution_note=$3,reviewed_by=$4,reviewer_shard_id=$5,reviewed_at=NOW() WHERE id=$1",
        [contestId, decision, note, targetShardId === (user.shardId || currentShardId2()) ? user.id : null, user.shardId || currentShardId2()]
      );
      if (decision === "accepted") {
        await client.query(
          "UPDATE public.account_occurrences SET status='void',resolved_at=NOW(),review_note=left(concat_ws(E'\\n',NULLIF(review_note,''),'Contest accepted: '||$2),2000) WHERE id=$1 AND owner_user_id=$3",
          [contest.occurrence_id, note, contest.owner_user_id]
        );
        await client.query("UPDATE public.account_warnings SET state='withdrawn' WHERE occurrence_id=$1 AND state IN ('issued','acknowledged')", [contest.occurrence_id]);
        await client.query("UPDATE public.account_access_restrictions SET state='lifted',lifted_at=NOW() WHERE source_occurrence_id=$1 AND state='active'", [contest.occurrence_id]);
        await client.query("UPDATE public.account_charges SET status='cancelled',updated_at=NOW(),metadata=metadata||jsonb_build_object('contestOutcome','accepted','contestResolution',$2) WHERE related_occurrence_id=$1 AND charge_type='penalty' AND status IN ('draft','awaiting_payment','failed')", [contest.occurrence_id, note]);
        await client.query("UPDATE public.account_charges SET status='manual_review',updated_at=NOW(),metadata=metadata||jsonb_build_object('contestOutcome','accepted','refundReviewRequired',true,'contestResolution',$2) WHERE related_occurrence_id=$1 AND charge_type='penalty' AND status='paid'", [contest.occurrence_id, note]);
      }
      await recordCommercialAudit(client, targetShardId === currentShardId2() ? user.id : null, "commercial_contest_reviewed", "account_occurrence_contest", contestId, {
        adminUserId: user.id,
        adminShardId: currentShardId2(),
        occurrenceId: contest.occurrence_id,
        decision,
        reason: note
      });
      await client.query("COMMIT");
      let auditRecorded = true;
      try {
        await directoryPool2.query(
          "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,$2,'occurrence_contest',$3,$4,$5::jsonb,$6::jsonb,'success',$7)",
          [user.id, "contest_review_" + decision, contestId, note, JSON.stringify({ status: "pending", shardId: targetShardId }), JSON.stringify({ status: decision, accessRestored: decision === "accepted" }), origin]
        );
      } catch {
        auditRecorded = false;
      }
      return json2({ ok: true, contest: { id: contestId, status: decision }, accessRestored: decision === "accepted", auditRecorded }, 200, origin);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Occurrence contest review failed", error.message);
      return json2({ error: "contest_review_failed" }, 503, origin);
    } finally {
      client.release();
    }
  }
  async function voidOccurrence(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), occurrenceId = typeof body.occurrenceId === "string" ? body.occurrenceId : "";
    const targetShardId = typeof body.shardId === "string" ? body.shardId : user.shardId || currentShardId2();
    const targetPool = accountPools2?.[targetShardId] || (targetShardId === currentShardId2() ? pool2 : null);
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1e3) : "";
    if (!targetPool || !UUID3.test(occurrenceId) || reason.length < 8) return json2({ error: "invalid_occurrence_void", message: "Choose a valid occurrence and shard and provide an administrative reason of at least eight characters." }, 400, origin);
    const client = await targetPool.connect();
    let checkoutSessionId = null, chargeStatus = null, refundReviewRequired = false;
    try {
      await client.query("BEGIN");
      const found = await client.query("SELECT id,owner_user_id,status,occurrence_type FROM public.account_occurrences WHERE id=$1 AND occurrence_type='simultaneous_profile_use' FOR UPDATE", [occurrenceId]);
      const occurrence = found.rows[0];
      if (!occurrence) {
        await client.query("ROLLBACK");
        return json2({ error: "occurrence_not_found" }, 404, origin);
      }
      if (occurrence.status === "void") {
        await client.query("ROLLBACK");
        return json2({ error: "occurrence_already_void" }, 409, origin);
      }
      const charges = await client.query("SELECT id,status,checkout_session_id FROM public.account_charges WHERE related_occurrence_id=$1 AND charge_type='penalty' ORDER BY created_at DESC FOR UPDATE", [occurrenceId]);
      for (const charge of charges.rows) {
        if (charge.status === "paid") {
          refundReviewRequired = true;
          chargeStatus = "manual_review";
          await client.query("UPDATE public.account_charges SET status='manual_review',updated_at=NOW(),metadata=metadata||jsonb_build_object('adminVoidReason',$2,'refundReviewRequired',true,'administrativelyVoidedAt',NOW()) WHERE id=$1 AND status='paid'", [charge.id, reason]);
        } else if (["draft", "awaiting_payment", "failed", "cancelled"].includes(charge.status)) {
          checkoutSessionId = checkoutSessionId || charge.checkout_session_id || null;
          chargeStatus = "cancelled";
          await client.query("UPDATE public.account_charges SET status='cancelled',updated_at=NOW(),metadata=metadata||jsonb_build_object('adminVoidReason',$2,'administrativelyVoidedAt',NOW()) WHERE id=$1 AND status IN ('draft','awaiting_payment','failed','cancelled')", [charge.id, reason]);
        }
      }
      await client.query(
        "UPDATE public.account_occurrences SET status='void',resolved_at=NOW(),reviewed_by=$2,review_note=left(concat_ws(E'\\n',NULLIF(review_note,''),'Administrative cancellation: '||$3),2000),context=context||jsonb_build_object('administrativeVoidReason',$3,'administrativelyVoidedBy',$4) WHERE id=$1",
        [occurrenceId, targetShardId === (user.shardId || currentShardId2()) ? user.id : null, reason, user.id]
      );
      await client.query("UPDATE public.account_warnings SET state='withdrawn' WHERE occurrence_id=$1 AND state IN ('issued','acknowledged')", [occurrenceId]);
      await client.query("UPDATE public.account_access_restrictions SET state='lifted',lifted_at=NOW() WHERE source_occurrence_id=$1 AND state='active'", [occurrenceId]);
      await recordCommercialAudit(client, targetShardId === (user.shardId || currentShardId2()) ? user.id : null, "commercial_occurrence_administratively_voided", "account_occurrence", occurrenceId, {
        adminUserId: user.id,
        adminShardId: currentShardId2(),
        reason,
        chargeStatus,
        refundReviewRequired
      });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      console.error("Administrative occurrence cancellation failed", error.message);
      return json2({ error: "occurrence_void_failed", message: "The occurrence and its consequences could not be updated safely." }, 503, origin);
    } finally {
      client.release();
    }
    let checkoutExpired = !checkoutSessionId;
    if (checkoutSessionId && stripeReady()) {
      try {
        const response = await stripeFetch(STRIPE + "/checkout/sessions/" + encodeURIComponent(checkoutSessionId) + "/expire", {
          method: "POST",
          headers: { Authorization: "Bearer " + STRIPE_SECRET_KEY2, "Idempotency-Key": "southstabr-occurrence-void-" + occurrenceId }
        });
        const payload = await response.json().catch(() => ({}));
        checkoutExpired = response.ok && payload.status === "expired";
      } catch {
      }
    }
    return json2({
      ok: true,
      occurrenceId,
      status: "void",
      chargeStatus,
      checkoutExpired,
      refundReviewRequired,
      message: refundReviewRequired ? "Occurrence voided and access restored. A previously paid penalty was moved to manual refund review; no automatic refund was issued." : "Occurrence voided, unpaid penalty checkout cancelled and active restrictions lifted."
    }, 200, origin);
  }
  async function publishEnforcementConfig(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req);
    const stage2 = Number(body.stage2GapSeconds), stage3 = Number(body.stage3GapSeconds), stage4 = Number(body.stage4GapSeconds);
    const url = typeof body.documentUrl === "string" ? body.documentUrl.trim() : "";
    const effective = typeof body.effectiveAt === "string" ? new Date(body.effectiveAt) : null;
    const validUrl = (() => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && parsed.origin === SITE && parsed.pathname !== "/";
      } catch {
        return false;
      }
    })();
    if (!Number.isSafeInteger(stage2) || stage2 <= 0 || !Number.isSafeInteger(stage3) || stage3 <= 0 || !Number.isSafeInteger(stage4) || stage4 <= 0 || !validUrl || !effective || Number.isNaN(effective.getTime()) || effective.getTime() < Date.now() - 6e4 || body.legalApprovalConfirmed !== true)
      return json2({ error: "invalid_enforcement_config", message: "Publish three positive tolerance intervals, an official policy document, an effective date and explicit legal approval." }, 400, origin);
    const targets = accountPools2 ? Object.entries(accountPools2) : [[currentShardId2(), pool2]], clients = [], committed = [];
    try {
      for (const [shardId, database] of targets) {
        const client = await database.connect();
        clients.push({ shardId, database, client });
        await client.query("BEGIN");
        await client.query(
          "INSERT INTO public.commercial_enforcement_config(config_key,stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds,policy_document_url,effective_at,approved_by,updated_at) VALUES('default',$1,$2,$3,$4,$5,$6,NOW()) ON CONFLICT(config_key) DO UPDATE SET stage_2_gap_seconds=EXCLUDED.stage_2_gap_seconds,stage_3_gap_seconds=EXCLUDED.stage_3_gap_seconds,stage_4_gap_seconds=EXCLUDED.stage_4_gap_seconds,policy_document_url=EXCLUDED.policy_document_url,effective_at=EXCLUDED.effective_at,approved_by=EXCLUDED.approved_by,updated_at=NOW()",
          [stage2, stage3, stage4, url, effective.toISOString(), shardId === currentShardId2() ? user.id : null]
        );
        await recordCommercialAudit(client, shardId === currentShardId2() ? user.id : null, "commercial_enforcement_config_published", "commercial_enforcement_config", null, {
          adminUserId: user.id,
          adminShardId: currentShardId2(),
          stage2GapSeconds: stage2,
          stage3GapSeconds: stage3,
          stage4GapSeconds: stage4,
          documentUrl: url,
          effectiveAt: effective.toISOString()
        });
      }
      for (const entry of clients) {
        await entry.client.query("COMMIT");
        committed.push(entry.shardId);
      }
      return json2({ ok: true, config: { stage2GapSeconds: stage2, stage3GapSeconds: stage3, stage4GapSeconds: stage4, documentUrl: url, effectiveAt: effective.toISOString() }, shards: committed }, 201, origin);
    } catch (error) {
      for (const entry of clients) if (!committed.includes(entry.shardId)) await entry.client.query("ROLLBACK").catch(() => {
      });
      if (committed.length) await Promise.all(committed.map((shardId) => (accountPools2?.[shardId] || pool2).query("UPDATE public.commercial_enforcement_config SET effective_at=NULL,updated_at=NOW() WHERE config_key='default'").catch(() => {
      })));
      return json2({ error: "enforcement_config_publish_failed", message: "The tolerance intervals were not safely published across every account shard." }, 503, origin);
    } finally {
      for (const entry of clients) entry.client.release();
    }
  }
  async function publishPolicy(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), code = ["plan_change_fee", "simultaneous_use_penalty"].includes(body.policyCode) ? body.policyCode : "";
    const version = typeof body.version === "string" ? body.version.trim().slice(0, 80) : "";
    const url = typeof body.documentUrl === "string" ? body.documentUrl.trim() : "", effective = typeof body.effectiveAt === "string" ? new Date(body.effectiveAt) : null;
    const validUrl = (() => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && parsed.origin === SITE && parsed.pathname !== "/";
      } catch {
        return false;
      }
    })();
    if (!code || !version || !validUrl || !effective || Number.isNaN(effective.getTime()) || effective.getTime() < Date.now() - 6e4 || body.legalApprovalConfirmed !== true)
      return json2({ error: "invalid_policy", message: "Confirm legal approval and provide a version, published official policy URL and valid effective date. Amounts are calculated from the applicable monthly plan." }, 400, origin);
    const targets = accountPools2 ? Object.entries(accountPools2) : [[currentShardId2(), pool2]];
    const clients = [], committed = [], policyId = randomUUID2();
    try {
      for (const [shardId, database] of targets) {
        const client = await database.connect();
        clients.push({ shardId, database, client });
        await client.query("BEGIN");
        const duplicate = await client.query("SELECT id FROM public.commercial_policies WHERE policy_code=$1 AND version=$2 LIMIT 1", [code, version]);
        if (duplicate.rowCount) throw Object.assign(new Error("A policy with this version already exists."), { code: "policy_version_conflict" });
        await client.query("UPDATE public.commercial_policies SET enabled=FALSE,updated_at=NOW() WHERE policy_code=$1 AND enabled=TRUE", [code]);
        await client.query(
          "INSERT INTO public.commercial_policies(id,policy_code,version,amount_cents,currency,enabled,policy_document_url,published_at,effective_at,created_by) VALUES($1,$2,$3,NULL,'BRL',TRUE,$4,NOW(),$5,$6)",
          [policyId, code, version, url, effective.toISOString(), shardId === currentShardId2() ? user.id : null]
        );
        await recordCommercialAudit(client, shardId === currentShardId2() ? user.id : null, "commercial_policy_published", "commercial_policy", policyId, {
          adminUserId: user.id,
          adminShardId: currentShardId2(),
          policyCode: code,
          version,
          documentUrl: url,
          effectiveAt: effective.toISOString()
        });
      }
      for (const entry of clients) {
        await entry.client.query("COMMIT");
        committed.push(entry.shardId);
      }
      return json2({ ok: true, policy: { id: policyId, policy_code: code, amount_basis: "active_or_destination_plan_monthly_price", version, amount_cents: null, currency: "BRL", enabled: true, policy_document_url: url, published_at: (/* @__PURE__ */ new Date()).toISOString(), effective_at: effective.toISOString() }, shards: committed }, 201, origin);
    } catch (error) {
      for (const entry of clients) if (!committed.includes(entry.shardId)) await entry.client.query("ROLLBACK").catch(() => {
      });
      if (committed.length) await Promise.all(committed.map((shardId) => (accountPools2?.[shardId] || pool2).query("UPDATE public.commercial_policies SET enabled=FALSE,updated_at=NOW() WHERE id=$1", [policyId]).catch(() => {
      })));
      console.error("Commercial policy publication failed", error.message);
      return json2({ error: error.code || "policy_publish_failed", message: "The policy was not safely published across all account shards. No new fee or penalty should be issued." }, error.code === "policy_version_conflict" ? 409 : 503, origin);
    } finally {
      for (const entry of clients) entry.client.release();
    }
  }
  async function savePlan(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), requestedPlanId = typeof body.planId === "string" ? body.planId : "", planId = requestedPlanId || randomUUID2();
    const code = typeof body.code === "string" ? body.code.trim().toLowerCase() : "", name = typeof body.name === "string" ? body.name.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 2e3) : "", price = Number(body.priceCents);
    const currency = typeof body.currency === "string" ? body.currency : "BRL", interval = typeof body.billingInterval === "string" ? body.billingInterval : "monthly";
    const tier = typeof body.tierCode === "string" ? body.tierCode : "", seats = Number(body.familySeats), sort = Number(body.sortOrder);
    const active = body.isActive === true, purchasable = body.isPurchasable === true;
    const includedSystems = Array.isArray(body.includedSystems) ? [...new Set(body.includedSystems.filter((value) => typeof value === "string").map((value) => value.trim().toUpperCase()))] : null;
    const includedAreas = Array.isArray(body.includedAreas) ? body.includedAreas : null;
    const supportedTiers = /* @__PURE__ */ new Set(["essential", "plus", "premium", "family-premium", "family-advanced", "family-ultimate"]);
    const familyTier = tier.startsWith("family-");
    if (!UUID3.test(planId) || !requestedPlanId && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code) || requestedPlanId && code.length > 0 && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code) || name.length < 2 || name.length > 100 || !Number.isSafeInteger(price) || price < 100 || currency !== "BRL" || interval !== "monthly" || !supportedTiers.has(tier) || !Number.isInteger(seats) || seats < 0 || seats > 20 || familyTier && seats < 1 || !familyTier && seats !== 0 || !Number.isInteger(sort) || sort < 0 || sort > 9999 || typeof body.isActive !== "boolean" || typeof body.isPurchasable !== "boolean" || !includedSystems || includedSystems.length > 100 || includedSystems.some((code2) => !/^[A-Z0-9_-]{2,30}$/.test(code2)) || includedAreas !== null && !includedAreas.every((area) => area && typeof area === "object" && typeof area.code === "string" && typeof area.accessKey === "string" && area.entitlements && typeof area.entitlements === "object" && !Array.isArray(area.entitlements) && JSON.stringify(area.entitlements).length <= 12e3))
      return json2({ error: "invalid_plan", message: "Use a unique plan code, name, BRL price, monthly interval, supported tier, a valid family-seat allowance and explicit availability settings." }, 400, origin);
    if (purchasable && !active) return json2({ error: "inactive_plan_cannot_be_sold", message: "An inactive plan cannot be enabled for purchase." }, 409, origin);
    const targets = accountPools2 ? Object.entries(accountPools2) : [[currentShardId2(), pool2]], clients = [], committed = [];
    let savedPlan = null;
    try {
      for (const [shardId, database] of targets) {
        const client = await database.connect();
        clients.push({ shardId, database, client });
        await client.query("BEGIN");
        let existing = null;
        if (requestedPlanId) {
          const found = await client.query("SELECT id,code,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable FROM public.plans WHERE id=$1 FOR UPDATE", [planId]);
          existing = found.rows[0] || null;
          if (!existing) throw Object.assign(new Error("The selected plan does not exist in every account shard."), { code: "plan_shard_mismatch" });
          if (code && existing.code !== code) throw Object.assign(new Error("Plan codes are immutable after creation."), { code: "plan_code_immutable" });
        } else {
          const collision = await client.query("SELECT id FROM public.plans WHERE code=$1 LIMIT 1", [code]);
          if (collision.rowCount) throw Object.assign(new Error("This plan code already exists."), { code: "plan_code_conflict" });
        }
        if (existing && (existing.tier_code !== tier || Number(existing.family_seats) !== seats || existing.is_active && !active)) {
          const attached = await client.query("SELECT id FROM public.subscriptions WHERE plan_id=$1 AND status='active' AND current_period_end>NOW() LIMIT 1", [planId]);
          if (attached.rowCount) throw Object.assign(new Error("This plan has active memberships. Its access tier, family-seat allowance and active status cannot be changed until those memberships have ended or been migrated."), { code: "plan_has_active_memberships" });
        }
        const priceChanged = existing && (Number(existing.price_cents) !== price || existing.currency !== currency || existing.billing_interval !== interval);
        if (purchasable && !stripeReady() && !(existing?.is_purchasable && !priceChanged) || existing?.is_purchasable && priceChanged && !stripeReady())
          throw Object.assign(new Error("The Stripe API credential is required before enabling a new plan or changing the price of a plan already on sale."), { code: "stripe_not_configured" });
        const saved = existing ? await client.query(
          "UPDATE public.plans SET name=$2,description=$3,price_cents=$4,currency=$5,billing_interval=$6,tier_code=$7,family_seats=$8,is_active=$9,is_purchasable=$10,sort_order=$11 WHERE id=$1 RETURNING id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order",
          [planId, name, description || null, price, currency, interval, tier, seats, active, active && purchasable, sort]
        ) : await client.query(
          "INSERT INTO public.plans(id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id,code,name,description,price_cents,currency,billing_interval,tier_code,family_seats,is_active,is_purchasable,sort_order",
          [planId, code, name, description || null, price, currency, interval, tier, seats, active, active && purchasable, sort]
        );
        savedPlan = saved.rows[0];
        const activeSystems = await client.query("SELECT id,code,access_key,entitlement_template FROM public.systems WHERE is_active=TRUE ORDER BY code");
        const systemMap = new Map(activeSystems.rows.map((row) => [row.code, row]));
        if (includedSystems.some((code2) => !systemMap.has(code2))) throw Object.assign(new Error("One or more selected areas are not active on every account shard."), { code: "plan_system_mismatch" });
        const areaMap = new Map((includedAreas || includedSystems.map((code2) => ({ code: code2, accessKey: systemMap.get(code2).access_key, entitlements: systemMap.get(code2).entitlement_template || {} }))).map((area) => [area.code, area]));
        if (areaMap.size !== includedSystems.length || includedSystems.some((code2) => areaMap.get(code2)?.accessKey !== systemMap.get(code2).access_key)) throw Object.assign(new Error("The selected area access keys do not match the canonical system registry."), { code: "plan_area_key_mismatch" });
        await client.query("DELETE FROM public.plan_area_entitlements WHERE plan_id=$1", [planId]);
        await client.query("DELETE FROM public.plan_system_access WHERE plan_id=$1", [planId]);
        for (const code2 of includedSystems) {
          const system = systemMap.get(code2), area = areaMap.get(code2);
          await client.query("INSERT INTO public.plan_system_access(plan_id,system_id) VALUES($1,$2)", [planId, system.id]);
          await client.query(
            "INSERT INTO public.plan_area_entitlements(plan_id,system_id,access_key,enabled,entitlements,updated_at) VALUES($1,$2,$3,TRUE,$4::jsonb,NOW())",
            [planId, system.id, system.access_key, JSON.stringify(area.entitlements || system.entitlement_template || {})]
          );
        }
        const areasLimit = includedSystems.length;
        const featureRows = [["areas.total_limit", areasLimit], ["areas.individual_limit", areasLimit], ["areas.family_exclusive_limit", 0]];
        if (familyTier) featureRows.push(["family.extra_guest_accounts", seats]);
        for (const [featureCode, featureValue] of featureRows) await client.query(
          "INSERT INTO public.plan_feature_values(plan_id,product_code,feature_code,feature_value,updated_at) VALUES($1,'CORE',$2,$3::jsonb,NOW()) ON CONFLICT(plan_id,product_code,feature_code) DO UPDATE SET feature_value=EXCLUDED.feature_value,updated_at=NOW()",
          [planId, featureCode, JSON.stringify(featureValue)]
        );
        if (!familyTier) await client.query("DELETE FROM public.plan_feature_values WHERE plan_id=$1 AND product_code='CORE' AND feature_code='family.extra_guest_accounts'", [planId]);
      }
      for (const entry of clients) {
        await entry.client.query("COMMIT");
        committed.push(entry.shardId);
      }
      return json2({ ok: true, plan: savedPlan, shards: committed }, 200, origin);
    } catch (error) {
      for (const entry of clients) if (!committed.includes(entry.shardId)) await entry.client.query("ROLLBACK").catch(() => {
      });
      if (committed.length) await Promise.all(committed.map((shardId) => (accountPools2?.[shardId] || pool2).query("UPDATE public.plans SET is_purchasable=FALSE WHERE id=$1", [planId]).catch(() => {
      })));
      console.error("Commercial plan save failed", error.message);
      const conflict = ["plan_code_conflict", "plan_code_immutable", "plan_shard_mismatch", "plan_has_active_memberships", "plan_system_mismatch", "plan_area_key_mismatch"].includes(error.code);
      return json2({ error: error.code || "plan_save_failed", message: error.message || "The plan could not be saved on every account shard." }, conflict ? 409 : error.code === "stripe_not_configured" ? 409 : 503, origin);
    } finally {
      for (const entry of clients) entry.client.release();
    }
  }
  async function setPlanAvailability(req, origin) {
    const user = await admin(req, origin);
    if (user.response) return user.response;
    const body = await bodyOf2(req), id = typeof body.planId === "string" ? body.planId : "";
    if (!UUID3.test(id) || typeof body.isPurchasable !== "boolean") return json2({ error: "invalid_plan_update" }, 400, origin);
    if (body.isPurchasable && !stripeReady()) return json2({ error: "stripe_not_configured", message: "Configure the server Stripe secret before enabling checkout." }, 409, origin);
    const targets = accountPools2 ? Object.entries(accountPools2) : [[currentShardId2(), pool2]];
    const results = await Promise.all(targets.map(async ([shardId, database]) => ({ shardId, result: await database.query("UPDATE public.plans SET is_purchasable=$2 WHERE id=$1 AND is_active=TRUE AND price_cents>=100 AND currency='BRL' RETURNING id,code,name,price_cents,currency,is_active,is_purchasable", [id, body.isPurchasable]) }))).catch(() => null);
    if (!results || results.some((entry) => !entry.result.rowCount)) {
      await Promise.all(targets.map(([, database]) => database.query("UPDATE public.plans SET is_purchasable=FALSE WHERE id=$1", [id]).catch(() => {
      })));
      return json2({ error: "plan_unavailable", message: "The plan could not be updated consistently across all account shards." }, 409, origin);
    }
    return json2({ ok: true, plan: results[0].result.rows[0], shards: results.map((entry) => entry.shardId) }, 200, origin);
  }
  async function handleChargeRefundWebhook(event, refundObject) {
    const paymentIntentId = typeof refundObject.payment_intent === "string" ? refundObject.payment_intent : typeof refundObject.payment_intent?.id === "string" ? refundObject.payment_intent.id : "";
    if (!paymentIntentId) return { ok: true, ignored: true, reason: "refund_missing_payment_intent" };
    if (!stripeReady()) throw new Error("Stripe API credentials are required to reconcile refund events.");
    const paymentIntentResponse = await stripeFetch("https://api.stripe.com/v1/payment_intents/" + encodeURIComponent(paymentIntentId), {
      headers: { Authorization: "Bearer " + STRIPE_SECRET_KEY2 }
    });
    const paymentIntent = await paymentIntentResponse.json().catch(() => ({}));
    if (!paymentIntentResponse.ok || paymentIntent.id !== paymentIntentId) throw new Error("Stripe PaymentIntent could not be verified for the refund event.");
    const chargeId = typeof paymentIntent.metadata?.charge_id === "string" ? paymentIntent.metadata.charge_id : "";
    if (!UUID3.test(chargeId)) {
      for (const [membershipShardId, membershipPool] of Object.entries(accountPools2 || {})) {
        const paymentLookup = await membershipPool.query(
          "SELECT id,user_id,status,amount_cents,currency,provider_transaction_id,provider_paid_amount_cents FROM public.payments WHERE provider='stripe' AND provider_transaction_id=$1 LIMIT 1",
          [paymentIntentId]
        );
        const payment = paymentLookup.rows[0];
        if (!payment) continue;
        const membershipClient = await membershipPool.connect();
        try {
          await membershipClient.query("BEGIN");
          const locked = await membershipClient.query(
            "SELECT id,status,amount_cents,currency,provider_transaction_id,provider_paid_amount_cents FROM public.payments WHERE id=$1 AND provider='stripe' AND provider_transaction_id=$2 FOR UPDATE",
            [payment.id, paymentIntentId]
          );
          const current = locked.rows[0];
          if (!current) {
            await membershipClient.query("ROLLBACK");
            continue;
          }
          const digest2 = hash(JSON.stringify(event));
          const inserted = await membershipClient.query(
            "INSERT INTO public.payment_events(provider,provider_event_id,payment_id,event_type,payload_sha256,processing_status,received_at) VALUES('stripe',$1,$2,$3,$4,'received',NOW()) ON CONFLICT(provider,provider_event_id) DO UPDATE SET received_at=NOW() WHERE public.payment_events.processing_status IN ('received','failed') RETURNING id",
            [event.id, current.id, event.type, digest2]
          );
          if (!inserted.rowCount) {
            await membershipClient.query("COMMIT");
            return { ok: true, duplicate: true, paymentId: current.id, shard: membershipShardId };
          }
          const eventRowId = inserted.rows[0].id;
          const paidCents = Number(current.provider_paid_amount_cents || current.amount_cents);
          const refundedCents = Number(refundObject.amount_refunded);
          const currency = String(refundObject.currency || "").toUpperCase();
          const refundRows = Array.isArray(refundObject.refunds?.data) ? refundObject.refunds.data : [];
          const refundStatusesVerified = refundRows.length > 0 && !refundObject.refunds?.has_more && refundRows.every((item) => item?.status === "succeeded");
          const refundIds = refundRows.map((item) => item?.id).filter((id) => typeof id === "string").slice(0, 20);
          const valid = refundStatusesVerified && paymentIntent.status === "succeeded" && paymentIntent.livemode === event.livemode && Number(paymentIntent.amount) === paidCents && Number(refundObject.amount) === paidCents && currency === String(current.currency).trim().toUpperCase() && Number.isSafeInteger(refundedCents) && refundedCents > 0 && refundedCents <= paidCents;
          const fullyRefunded = valid && refundedCents >= paidCents;
          const result = {
            paymentIntentId,
            providerChargeId: refundObject.id || null,
            refundIds,
            amountRefundedCents: Number.isFinite(refundedCents) ? refundedCents : null,
            originalAmountCents: paidCents,
            currency,
            refundStatusesVerified,
            fullyRefunded,
            requiresManualReview: true,
            reason: valid ? fullyRefunded ? "membership_payment_refunded" : "membership_partial_refund_requires_review" : "membership_refund_validation_mismatch"
          };
          await membershipClient.query(
            "UPDATE public.payments SET status=$2 WHERE id=$1 AND status<>'rejected'",
            [current.id, fullyRefunded ? "refunded" : "disputed"]
          );
          await membershipClient.query(
            "UPDATE public.payment_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
            [eventRowId, JSON.stringify(result)]
          );
          await membershipClient.query("COMMIT");
          return { ok: true, refunded: fullyRefunded, manualReview: true, paymentId: current.id, shard: membershipShardId, ...result };
        } catch (error) {
          await membershipClient.query("ROLLBACK").catch(() => {
          });
          throw error;
        } finally {
          membershipClient.release();
        }
      }
      return { ok: true, ignored: true, reason: "payment_intent_not_mapped" };
    }
    const directoryResult = await directoryPool2.query(
      "SELECT shard_id FROM public.account_charge_directory WHERE provider='stripe' AND charge_id=$1 LIMIT 1",
      [chargeId]
    );
    const shardId = directoryResult.rows[0]?.shard_id;
    const targetPool = shardId && accountPools2?.[shardId] ? accountPools2[shardId] : shardId === currentShardId2() ? pool2 : null;
    if (!targetPool) throw new Error("The refund charge could not be routed to its account shard.");
    const client = await targetPool.connect();
    try {
      await client.query("BEGIN");
      const chargeResult = await client.query(
        "SELECT id,owner_user_id,charge_type,status,amount_cents,currency,related_occurrence_id,payment_intent_id,metadata FROM public.account_charges WHERE id=$1 AND provider='stripe' AND payment_intent_id=$2 FOR UPDATE",
        [chargeId, paymentIntentId]
      );
      const charge = chargeResult.rows[0];
      if (!charge) throw new Error("The refund PaymentIntent does not match an issued Southstabr charge.");
      const digest2 = hash(JSON.stringify(event));
      const inserted = await client.query(
        "INSERT INTO public.account_charge_events(provider,provider_event_id,event_type,charge_id,payload_sha256,processing_status) VALUES('stripe',$1,$2,$3,$4,'received') ON CONFLICT(provider,provider_event_id) DO UPDATE SET processing_status='received',payload_sha256=EXCLUDED.payload_sha256,received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE public.account_charge_events.processing_status IN ('received','failed') RETURNING id",
        [event.id, event.type, charge.id, digest2]
      );
      if (!inserted.rowCount) {
        await client.query("COMMIT");
        return { ok: true, duplicate: true, charge: charge.id };
      }
      const eventRowId = inserted.rows[0].id;
      const totalCents = Number(refundObject.amount);
      const refundedCents = Number(refundObject.amount_refunded);
      const currency = String(refundObject.currency || "").toUpperCase();
      const refundRows = Array.isArray(refundObject.refunds?.data) ? refundObject.refunds.data : [];
      const refundStatusesVerified = refundRows.length > 0 && !refundObject.refunds?.has_more && refundRows.every((item) => item?.status === "succeeded");
      const valid = refundStatusesVerified && paymentIntent.status === "succeeded" && paymentIntent.livemode === event.livemode && Number(paymentIntent.amount) === Number(charge.amount_cents) && totalCents === Number(charge.amount_cents) && currency === String(charge.currency).trim().toUpperCase() && Number.isSafeInteger(refundedCents) && refundedCents > 0 && refundedCents <= Number(charge.amount_cents);
      const fullyRefunded = valid && refundedCents >= Number(charge.amount_cents);
      const refundIds = refundRows.map((item) => item?.id).filter((id) => typeof id === "string").slice(0, 20);
      const result = {
        paymentIntentId,
        providerChargeId: refundObject.id || null,
        refundIds,
        amountRefundedCents: Number.isFinite(refundedCents) ? refundedCents : null,
        originalAmountCents: Number(charge.amount_cents),
        currency,
        refundStatusesVerified,
        fullyRefunded,
        requiresManualReview: true,
        reason: valid ? fullyRefunded ? "full_refund_recorded_pending_business_review" : "partial_refund_requires_review" : "refund_validation_mismatch"
      };
      const nextStatus = valid && fullyRefunded ? "refunded" : "manual_review";
      await client.query(
        "UPDATE public.account_charges SET status=$2,metadata=metadata||$3::jsonb,updated_at=NOW() WHERE id=$1",
        [charge.id, nextStatus, JSON.stringify({ refund: { ...result, eventId: event.id, receivedAt: (/* @__PURE__ */ new Date()).toISOString() } })]
      );
      await client.query(
        "UPDATE public.account_charge_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
        [eventRowId, JSON.stringify(result)]
      );
      await client.query("COMMIT");
      return { ok: true, refunded: nextStatus === "refunded", manualReview: nextStatus === "manual_review", charge: charge.id, ...result };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
  }
  async function handleChargeWebhook(event) {
    if (!stripeEventMatchesConfiguredMode(event, STRIPE_SECRET_KEY2)) return { ok: true, ignored: true, reason: "livemode_mismatch" };
    const session = event?.data?.object || {};
    if (event?.type === "charge.refunded") return await handleChargeRefundWebhook(event, session);
    const order = typeof session.client_reference_id === "string" ? session.client_reference_id : "";
    const allowed = ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired"];
    if (!order || !allowed.includes(event?.type)) return null;
    const lookup = await pool2.query("SELECT id,owner_user_id,charge_type,status,provider_order_id,amount_cents,currency,related_occurrence_id,checkout_session_id,metadata FROM public.account_charges WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1", [order]);
    const charge = lookup.rows[0];
    if (!charge) return null;
    const raw = JSON.stringify(event), digest2 = hash(raw);
    const inserted = await pool2.query("INSERT INTO public.account_charge_events(provider,provider_event_id,event_type,charge_id,payload_sha256,processing_status) VALUES('stripe',$1,$2,$3,$4,'received') ON CONFLICT(provider,provider_event_id) DO UPDATE SET processing_status='received',payload_sha256=EXCLUDED.payload_sha256,received_at=NOW(),processed_at=NULL,result='{}'::jsonb WHERE public.account_charge_events.processing_status IN ('received','failed') RETURNING id", [event.id, event.type, charge.id, digest2]);
    if (!inserted.rowCount) return { ok: true, duplicate: true, charge: charge.id };
    const eventId = inserted.rows[0].id;
    const setEvent = (status, result) => pool2.query("UPDATE public.account_charge_events SET processing_status=$2,processed_at=NOW(),result=$3::jsonb WHERE id=$1", [eventId, status, JSON.stringify(result || {})]);
    const expectedAttempt = Math.max(1, Number(charge.metadata?.checkoutAttempt || 1));
    const eventAttempt = Math.max(1, Number(session.metadata?.checkout_attempt || 1));
    const sameCheckoutAttempt = eventAttempt === expectedAttempt && session.id?.startsWith("cs_") && (!charge.checkout_session_id || charge.checkout_session_id === session.id);
    if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      if (!sameCheckoutAttempt) {
        await setEvent("ignored", { reason: "stale_checkout_attempt" });
        return { ok: true, ignored: true, stale: true };
      }
      const next = event.type.endsWith("expired") ? "cancelled" : "failed";
      const changed = await pool2.query("UPDATE public.account_charges SET status=$2,checkout_session_id=COALESCE(checkout_session_id,$3),checkout_url=NULL,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment') AND COALESCE((metadata->>'checkoutAttempt')::integer,1)=$4 RETURNING id", [charge.id, next, session.id, expectedAttempt]);
      if (!changed.rowCount) {
        await setEvent("ignored", { reason: "stale_or_already_processed_checkout_attempt" });
        return { ok: true, ignored: true, stale: true };
      }
      if (charge.charge_type === "plan_change_fee") await pool2.query("UPDATE public.plan_change_requests SET status='expired',updated_at=NOW() WHERE charge_id=$1 AND status IN ('awaiting_payment','requested')", [charge.id]);
      await setEvent("processed", { status: next, checkoutAttempt: expectedAttempt });
      return { ok: true, processed: true, status: next };
    }
    if (!sameCheckoutAttempt) {
      await setEvent("ignored", { reason: "stale_checkout_attempt" });
      return { ok: true, ignored: true, stale: true };
    }
    if (event.type === "checkout.session.completed" && session.payment_status !== "paid") {
      await setEvent("processed", { pending: true, paymentStatus: session.payment_status || null, checkoutAttempt: expectedAttempt });
      return { ok: true, pending: true };
    }
    const expectedCheckoutAmount = Number(charge.metadata?.checkoutTotalAmountCents || charge.amount_cents);
    const valid = stripeEventMatchesConfiguredMode({ livemode: session.livemode }, STRIPE_SECRET_KEY2) && session.id?.startsWith("cs_") && session.status === "complete" && session.mode === "payment" && session.payment_status === "paid" && session.client_reference_id === charge.provider_order_id && session.metadata?.charge_id === charge.id && Number.isSafeInteger(expectedCheckoutAmount) && Number(session.amount_total) === expectedCheckoutAmount && String(session.currency || "").toUpperCase() === String(charge.currency).trim().toUpperCase();
    if (!valid) {
      await pool2.query(
        "UPDATE public.account_charges SET status='manual_review',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment','failed')",
        [charge.id, session.id, typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null, typeof session.customer === "string" ? session.customer : session.customer?.id || null]
      );
      await setEvent("manual_review", { reason: "checkout_session_mismatch" });
      return { ok: true, manualReview: true, charge: charge.id };
    }
    const client = await pool2.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT id,status,charge_type,related_occurrence_id,checkout_session_id,metadata FROM public.account_charges WHERE id=$1 FOR UPDATE", [charge.id]);
      const current = locked.rows[0];
      if (!current) {
        await client.query("UPDATE public.account_charge_events SET processing_status='ignored',processed_at=NOW() WHERE id=$1", [eventId]);
        await client.query("COMMIT");
        return { ok: true, ignored: true };
      }
      if (current.status === "paid") {
        await client.query("UPDATE public.account_charge_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1", [eventId, JSON.stringify({ alreadyPaid: true })]);
        await client.query("COMMIT");
        return { ok: true, alreadyPaid: true };
      }
      const currentAttempt = Math.max(1, Number(current.metadata?.checkoutAttempt || 1));
      if (currentAttempt !== eventAttempt || current.checkout_session_id && current.checkout_session_id !== session.id) {
        await client.query("UPDATE public.account_charge_events SET processing_status='ignored',processed_at=NOW(),result=$2::jsonb WHERE id=$1", [eventId, JSON.stringify({ reason: "stale_checkout_attempt" })]);
        await client.query("COMMIT");
        return { ok: true, ignored: true, stale: true };
      }
      const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id || null;
      const manualReview = async (reason, extra = {}) => {
        await client.query(
          "UPDATE public.account_charges SET status='manual_review',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,paid_at=COALESCE(paid_at,NOW()),updated_at=NOW() WHERE id=$1",
          [charge.id, session.id, paymentIntentId, customerId]
        );
        await client.query(
          "UPDATE public.account_charge_events SET processing_status='manual_review',processed_at=NOW(),result=$2::jsonb WHERE id=$1",
          [eventId, JSON.stringify({ reason, ...extra })]
        );
        await client.query("COMMIT");
        return { ok: true, manualReview: true, charge: charge.id, reason };
      };
      if (!["draft", "awaiting_payment", "failed"].includes(current.status)) return await manualReview("charge_not_payable", { chargeStatus: current.status });
      if (current.charge_type === "plan_change_fee") {
        const requestId = current.metadata?.planChangeRequestId, targetId = current.metadata?.requestedPlanId;
        if (!UUID3.test(String(requestId || "")) || !UUID3.test(String(targetId || ""))) return await manualReview("plan_change_metadata_invalid");
        const change = await client.query(
          "SELECT r.id,r.user_id,r.current_subscription_id,r.requested_plan_id,r.status,r.fee_amount_cents,r.initial_plan_amount_cents,r.initial_total_amount_cents,r.billing_day,r.billing_timezone,s.status AS subscription_status,(s.current_period_end>NOW()) AS subscription_period_active,s.currency AS current_currency,p.price_cents,p.currency,p.is_active,p.is_purchasable FROM public.plan_change_requests r JOIN public.subscriptions s ON s.id=r.current_subscription_id AND s.user_id=r.user_id JOIN public.plans p ON p.id=r.requested_plan_id WHERE r.id=$1 AND r.charge_id=$2 FOR UPDATE OF r,s",
          [requestId, charge.id]
        );
        if (!change.rowCount) {
          await client.query("UPDATE public.plan_change_requests SET status='cancelled',updated_at=NOW() WHERE id=$1 AND charge_id=$2 AND status IN ('awaiting_payment','requested')", [requestId, charge.id]);
          return await manualReview("plan_change_request_not_found");
        }
        const row = change.rows[0], fee = Number(row.fee_amount_cents), initialPlan = Number(row.initial_plan_amount_cents);
        const expectedTotal = initialPlan + fee;
        const metadataValid = Number.isSafeInteger(fee) && fee === Number(row.fee_amount_cents) && Number.isSafeInteger(initialPlan) && initialPlan === Number(row.price_cents) && Number(row.initial_total_amount_cents) === expectedTotal && Number(charge.amount_cents) === expectedTotal && Number(current.metadata?.initialPlanAmountCents) === initialPlan && Number(current.metadata?.feeAmountCents) === fee && Number(current.metadata?.checkoutTotalAmountCents) === expectedTotal && Number(session.amount_total) === expectedTotal && Number(session.metadata?.initial_plan_amount_cents) === initialPlan && Number(session.metadata?.change_fee_amount_cents) === fee;
        const eligible = metadataValid && row.requested_plan_id === targetId && ["awaiting_payment", "requested"].includes(row.status) && row.subscription_status === "active" && row.subscription_period_active === true && row.is_active === true && row.is_purchasable === true && row.currency === row.current_currency && Number.isInteger(Number(row.billing_day)) && validTimeZone(row.billing_timezone);
        if (!eligible) {
          const nextStatus = row.subscription_status === "expired" || row.subscription_period_active === false ? "expired" : "cancelled";
          if (["awaiting_payment", "requested"].includes(row.status)) await client.query("UPDATE public.plan_change_requests SET status=$2,updated_at=NOW() WHERE id=$1 AND status IN ('awaiting_payment','requested')", [row.id, nextStatus]);
          return await manualReview("plan_change_subscription_or_amount_not_eligible", { requestStatus: row.status, subscriptionStatus: row.subscription_status, metadataValid });
        }
        const cooldown = await client.query(
          "SELECT id FROM public.plan_change_requests WHERE user_id=$1 AND status='completed' AND completed_at>NOW()-INTERVAL '5 months' AND id<>$2 LIMIT 1",
          [row.user_id, row.id]
        );
        if (cooldown.rowCount) return await manualReview("plan_change_five_month_cooldown");
        let firstRecurringAt;
        const paymentConfirmedAt = Number(event.created) > 0 && Number.isSafeInteger(Number(event.created)) ? new Date(Number(event.created) * 1e3) : null;
        if (!paymentConfirmedAt || Number.isNaN(paymentConfirmedAt.getTime()))
          return await manualReview("stripe_event_timestamp_invalid");
        try {
          firstRecurringAt = calculateFirstRecurringDate(paymentConfirmedAt, Number(row.billing_day), row.billing_timezone);
        } catch {
          return await manualReview("plan_change_billing_schedule_invalid");
        }
        const updatedSubscription = await client.query(
          "UPDATE public.subscriptions SET plan_id=$2,price_cents=$3,currency=$4,current_period_start=NOW(),current_period_end=$5,billing_day=$6,billing_timezone=$7,next_billing_at=$5,updated_at=NOW() WHERE id=$1 AND status='active' AND current_period_end>NOW() RETURNING id",
          [row.current_subscription_id, targetId, row.price_cents, row.currency, firstRecurringAt, row.billing_day, row.billing_timezone]
        );
        if (!updatedSubscription.rowCount) {
          await client.query("UPDATE public.plan_change_requests SET status='expired',updated_at=NOW() WHERE id=$1 AND status IN ('awaiting_payment','requested')", [requestId]);
          return await manualReview("plan_change_subscription_changed");
        }
        const paymentOrder = charge.provider_order_id + ":initial-plan";
        await client.query(
          "INSERT INTO public.payments(user_id,subscription_id,provider,provider_payment_id,amount_cents,currency,status,paid_at,provider_order_id,provider_transaction_id,checkout_url,provider_customer_id,payment_confirmed_at,provider_paid_amount_cents) VALUES($1,$2,'stripe',$3,$4,$5,'approved',NOW(),$6,$7,$8,$9,NOW(),$10) ON CONFLICT(provider_order_id) WHERE provider_order_id IS NOT NULL DO NOTHING",
          [row.user_id, row.current_subscription_id, session.id, initialPlan, row.currency, paymentOrder, paymentIntentId, session.url, customerId, expectedTotal]
        );
        const completed = await client.query(
          "UPDATE public.plan_change_requests SET status='completed',confirmed_at=NOW(),completed_at=NOW(),first_recurring_at=$2,updated_at=NOW() WHERE id=$1 AND status IN ('awaiting_payment','requested') RETURNING id",
          [requestId, firstRecurringAt]
        );
        if (!completed.rowCount) throw new Error("Plan change request could not be completed after subscription update.");
      } else if (current.charge_type === "penalty" && current.related_occurrence_id) {
        const occurrence = await client.query("SELECT id,status FROM public.account_occurrences WHERE id=$1 AND owner_user_id=$2 FOR UPDATE", [current.related_occurrence_id, charge.owner_user_id]);
        if (!occurrence.rowCount || occurrence.rows[0].status !== "penalty_pending") return await manualReview("penalty_occurrence_not_pending");
        const resolved = await client.query("UPDATE public.account_occurrences SET status='resolved',resolved_at=NOW() WHERE id=$1 AND owner_user_id=$2 AND status='penalty_pending' RETURNING id", [current.related_occurrence_id, charge.owner_user_id]);
        if (!resolved.rowCount) return await manualReview("penalty_occurrence_state_changed");
        await client.query("UPDATE public.account_access_restrictions SET state='lifted',lifted_at=NOW() WHERE source_occurrence_id=$1 AND restriction_type='penalty_pending' AND state='active'", [current.related_occurrence_id]);
      } else if (current.charge_type !== "other") {
        return await manualReview("unsupported_charge_type", { chargeType: current.charge_type });
      }
      const paid = await client.query(
        "UPDATE public.account_charges SET status='paid',checkout_session_id=$2,payment_intent_id=$3,provider_customer_id=$4,paid_at=NOW(),updated_at=NOW() WHERE id=$1 AND status IN ('draft','awaiting_payment','failed') RETURNING id",
        [charge.id, session.id, paymentIntentId, customerId]
      );
      if (!paid.rowCount) throw new Error("Charge state changed before payment finalization.");
      await client.query("UPDATE public.account_charge_events SET processing_status='processed',processed_at=NOW(),result=$2::jsonb WHERE id=$1", [eventId, JSON.stringify({ chargePaid: true, checkoutSessionId: session.id })]);
      await client.query("COMMIT");
      return { ok: true, paid: true, charge: charge.id };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      await pool2.query("UPDATE public.account_charge_events SET processing_status='failed',processed_at=NOW(),result=$2::jsonb WHERE id=$1", [eventId, JSON.stringify({ reason: "charge_processing_failed" })]).catch(() => {
      });
      console.error("Independent charge webhook failed", error.message);
      throw error;
    } finally {
      client.release();
    }
  }
  return { overview, createPlanCheckout, previewPlanChange, changePlan, cancelPlanChange, reviewOccurrence, voidOccurrence, submitOccurrenceContest, reviewContest, publishEnforcementConfig, createPenaltyCheckout, retryPenaltyCheckout, acknowledgeWarning, publishPolicy, savePlan, setPlanAvailability, handleChargeWebhook };
}

// modules/family-management.mjs
function createFamilyManagementHandlers({ pool: pool2, directoryPool: directoryPool2, identity: identity2, refreshUserSession: refreshUserSession2, bodyOf: bodyOf2, json: json2 }) {
  async function removeGuest(req, origin) {
    const owner = await identity2(req);
    if (!owner) return json2({ error: "unauthorized" }, 401, origin);
    const headers = await refreshUserSession2(req, owner);
    const body = await bodyOf2(req);
    const membershipId = typeof body.membershipId === "string" ? body.membershipId.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(membershipId)) return json2({ error: "invalid_membership" }, 400, origin, headers);
    const client = await pool2.connect();
    let removed = null, revokedSessionCount = 0, financeTokenHashes = [];
    try {
      await client.query("BEGIN");
      const actorMembership = await client.query("SELECT 1 FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [owner.id]);
      if (actorMembership.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "family_guest_cannot_manage_members" }, 403, origin, headers);
      }
      const selected = await client.query(
        "SELECT m.id,m.family_id,m.owner_user_id,m.member_user_id,m.permissions,u.username,u.account_type FROM public.account_memberships m JOIN public.users u ON u.id=m.member_user_id WHERE m.id=$1 AND m.owner_user_id=$2 AND m.status='active' FOR UPDATE OF m,u",
        [membershipId, owner.id]
      );
      if (!selected.rowCount) {
        const prior = await client.query("SELECT 1 FROM public.account_relationship_history WHERE owner_user_id=$1 AND action='guest_removed' AND details->>'membershipId'=$2 LIMIT 1", [owner.id, membershipId]);
        await client.query("ROLLBACK");
        return prior.rowCount ? json2({ ok: true, alreadyRemoved: true, identityPreserved: true, dataPreserved: true }, 200, origin, headers) : json2({ error: "guest_not_found" }, 404, origin, headers);
      }
      const row = selected.rows[0];
      if (row.account_type !== "family_guest") {
        await client.query("ROLLBACK");
        return json2({ error: "family_identity_inconsistent" }, 409, origin, headers);
      }
      await client.query(
        "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$2,'guest_removed',jsonb_build_object('membershipId',$4::text,'permissions',$5::jsonb,'identityPreserved',true))",
        [row.family_id, owner.id, row.member_user_id, row.id, JSON.stringify(row.permissions || [])]
      );
      const tokens = await client.query("DELETE FROM public.finance_access_tokens WHERE user_id=$1 RETURNING token_hash", [row.member_user_id]);
      financeTokenHashes = tokens.rows.map((item) => item.token_hash);
      const sessions = await client.query("UPDATE public.sessions SET revoked_at=COALESCE(revoked_at,NOW()) WHERE user_id=$1 AND revoked_at IS NULL RETURNING id", [row.member_user_id]);
      revokedSessionCount = sessions.rowCount;
      await client.query("DELETE FROM public.account_memberships WHERE id=$1 AND owner_user_id=$2", [row.id, owner.id]);
      const changed = await client.query("UPDATE public.users SET account_type='individual',updated_at=NOW() WHERE id=$1 AND account_type='family_guest' RETURNING id", [row.member_user_id]);
      if (!changed.rowCount) throw Object.assign(new Error("The guest identity could not be detached safely."), { status: 409 });
      await client.query("COMMIT");
      removed = { membershipId: row.id, userId: row.member_user_id, username: row.username };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
    let directoryCleanupPending = false;
    try {
      await directoryPool2.query("UPDATE public.session_directory SET revoked_at=COALESCE(revoked_at,NOW()) WHERE user_id=$1 AND revoked_at IS NULL", [removed.userId]);
      for (const tokenHash of financeTokenHashes) {
        await directoryPool2.query("UPDATE public.finance_token_directory SET revoked_at=COALESCE(revoked_at,NOW()) WHERE token_hash=$1", [tokenHash]);
      }
    } catch (error) {
      directoryCleanupPending = true;
      console.error("[southstabr-core-api] family removal directory cleanup pending", error.message);
    }
    return json2({ ok: true, removed: { membershipId: removed.membershipId, username: removed.username }, memberAccountType: "individual", identityPreserved: true, dataPreserved: true, revokedSessionCount, directoryCleanupPending }, 200, origin, headers);
  }
  async function setGuestPermissions(req, origin) {
    const owner = await identity2(req);
    if (!owner) return json2({ error: "unauthorized" }, 401, origin);
    const headers = await refreshUserSession2(req, owner);
    const body = await bodyOf2(req);
    const membershipId = typeof body.membershipId === "string" ? body.membershipId.trim() : "";
    const hasProductAccess = Object.prototype.hasOwnProperty.call(body, "productAccess");
    const hasAreaPermissions = Array.isArray(body.areaPermissions);
    const areaPermissions = hasAreaPermissions ? body.areaPermissions : [];
    const accessKeyPattern = /^southstabr\.area\.[a-z0-9_]+\.access$/;
    if (!/^[0-9a-f-]{36}$/i.test(membershipId) || hasProductAccess && typeof body.productAccess !== "boolean" || !hasProductAccess && !hasAreaPermissions || areaPermissions.length > 100 || areaPermissions.some((item) => !item || typeof item !== "object" || typeof item.accessKey !== "string" || !accessKeyPattern.test(item.accessKey) || !["inherit", "allow", "deny", "custom"].includes(item.decision) || item.settings !== void 0 && (!item.settings || typeof item.settings !== "object" || Array.isArray(item.settings) || JSON.stringify(item.settings).length > 8e3))) {
      return json2({ error: "invalid_permission_request" }, 400, origin, headers);
    }
    const client = await pool2.connect();
    try {
      await client.query("BEGIN");
      const actorMembership = await client.query("SELECT 1 FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1", [owner.id]);
      if (actorMembership.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "family_guest_cannot_manage_permissions" }, 403, origin, headers);
      }
      const current = await client.query("SELECT id,family_id,member_user_id,permissions FROM public.account_memberships WHERE id=$1 AND owner_user_id=$2 AND status='active' FOR UPDATE", [membershipId, owner.id]);
      if (!current.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "guest_not_found" }, 404, origin, headers);
      }
      let permissions = Array.isArray(current.rows[0].permissions) ? current.rows[0].permissions : [];
      if (hasProductAccess) permissions = body.productAccess ? ["product_access"] : [];
      if (hasProductAccess) {
        await client.query("UPDATE public.account_memberships SET permissions=$1::jsonb WHERE id=$2 AND owner_user_id=$3 AND status='active'", [JSON.stringify(permissions), membershipId, owner.id]);
      }
      if (hasAreaPermissions) {
        const included = await client.query(
          "SELECT pae.access_key FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key JOIN public.subscriptions sub ON sub.plan_id=pae.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) AND s.is_active=TRUE AND pae.enabled=TRUE",
          [owner.id]
        );
        const allowedKeys = new Set(included.rows.map((row) => row.access_key));
        if (areaPermissions.some((item) => !allowedKeys.has(item.accessKey))) {
          await client.query("ROLLBACK");
          return json2({ error: "area_not_in_family_plan", message: "A Family owner can only manage area keys included in the active Family plan." }, 409, origin, headers);
        }
        for (const item of areaPermissions) {
          if (item.decision === "inherit") {
            await client.query("DELETE FROM public.account_membership_area_permissions WHERE membership_id=$1 AND access_key=$2", [membershipId, item.accessKey]);
          } else {
            const settings = item.settings && typeof item.settings === "object" ? item.settings : {};
            await client.query(
              "INSERT INTO public.account_membership_area_permissions(membership_id,access_key,decision,settings,updated_by,updated_at) VALUES($1,$2,$3,$4::jsonb,$5,NOW()) ON CONFLICT(membership_id,access_key) DO UPDATE SET decision=EXCLUDED.decision,settings=EXCLUDED.settings,updated_by=EXCLUDED.updated_by,updated_at=NOW()",
              [membershipId, item.accessKey, item.decision, JSON.stringify(settings), owner.id]
            );
          }
        }
      }
      const action = hasAreaPermissions && !hasProductAccess ? "guest_area_permissions_updated" : hasProductAccess && !body.productAccess ? "guest_suspended" : hasProductAccess && body.productAccess ? "guest_restored" : "guest_area_permissions_updated";
      await client.query(
        "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$2,$4,$5::jsonb)",
        [current.rows[0].family_id, owner.id, current.rows[0].member_user_id, action, JSON.stringify({ membershipId, permissions, areaPermissions })]
      );
      await client.query("COMMIT");
      return json2({ ok: true, permissions, areaPermissions, cacheInvalidated: true }, 200, origin, headers);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
  }
  async function leaveFamily(req, origin, requestedAction = "leave") {
    const guest = await identity2(req);
    if (!guest) return json2({ error: "unauthorized" }, 401, origin);
    const headers = await refreshUserSession2(req, guest);
    const body = await bodyOf2(req);
    if (body.confirm !== true) return json2({ error: "confirmation_required", message: "Confirm that you want to end the Family relationship and continue with this same identity as an individual account." }, 400, origin, headers);
    if (guest.account_type === "family_owner") return json2({ error: "family_owner_cannot_leave" }, 409, origin, headers);
    const client = await pool2.connect();
    let familyId = null, ownerUserId = null, individualPlanAvailable = false;
    try {
      await client.query("BEGIN");
      const account = await client.query("SELECT id,account_type FROM public.users WHERE id=$1 FOR UPDATE", [guest.id]);
      if (!account.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "account_not_found" }, 404, origin, headers);
      }
      const member = await client.query("SELECT id,family_id,owner_user_id,status,permissions FROM public.account_memberships WHERE member_user_id=$1 ORDER BY joined_at DESC NULLS LAST,id DESC LIMIT 1 FOR UPDATE", [guest.id]);
      if (!member.rowCount) {
        await client.query("ROLLBACK");
        return account.rows[0].account_type === "individual" ? json2({ ok: true, alreadyIndependent: true, accountType: "individual", identityPreserved: true, dataPreserved: true }, 200, origin, headers) : json2({ error: "family_relationship_inconsistent" }, 409, origin, headers);
      }
      if (account.rows[0].account_type !== "family_guest") {
        await client.query("ROLLBACK");
        return json2({ error: "family_relationship_inconsistent" }, 409, origin, headers);
      }
      const row = member.rows[0];
      familyId = row.family_id;
      ownerUserId = row.owner_user_id;
      const plan = await client.query("SELECT EXISTS(SELECT 1 FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats=0 AND public.subscription_has_valid_entitlement(sub.id)) AS available", [guest.id]);
      individualPlanAvailable = plan.rows[0]?.available === true;
      await client.query(
        "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$3,'guest_left',jsonb_build_object('membershipId',$4::text,'requestedAction',$5,'identityPreserved',true,'subscriptionTransferred',false))",
        [row.family_id, row.owner_user_id, guest.id, row.id, requestedAction]
      );
      await client.query("DELETE FROM public.account_memberships WHERE id=$1 AND member_user_id=$2", [row.id, guest.id]);
      const changed = await client.query("UPDATE public.users SET account_type='individual',updated_at=NOW() WHERE id=$1 AND account_type='family_guest' RETURNING id", [guest.id]);
      if (!changed.rowCount) throw Object.assign(new Error("The account could not be converted safely."), { status: 409 });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
    return json2({ ok: true, accountType: "individual", familyId, formerOwnerUserId: ownerUserId, identityPreserved: true, dataPreserved: true, subscriptionTransferred: false, individualPlanAvailable }, 200, origin, headers);
  }
  return { removeGuest, setGuestPermissions, leaveFamily };
}

// modules/friend-management.mjs
var UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var FRIEND_LIMIT = 10;
var REQUEST_LIMIT = 10;
function createFriendManagementHandlers({ directoryPool: directoryPool2, accountPools: accountPools2, identity: identity2, refreshUserSession: refreshUserSession2, effectiveEntitlementUserId: effectiveEntitlementUserId2, bodyOf: bodyOf2, json: json2 }) {
  const accountDatabase = (shardId) => accountPools2?.[shardId] || null;
  async function publicAccount(userId) {
    const route = await directoryPool2.query(
      "SELECT shard_id,account_status FROM public.account_directory WHERE user_id=$1 LIMIT 1",
      [userId]
    );
    const row = route.rows[0];
    if (!row || row.account_status !== "active") return null;
    const database = accountDatabase(row.shard_id);
    if (!database) return null;
    const profile = await database.query(
      "SELECT u.id,u.username,u.status,ap.public_profile_id,ap.display_name FROM public.users u JOIN public.account_profiles ap ON ap.user_id=u.id WHERE u.id=$1 LIMIT 1",
      [userId]
    );
    const item = profile.rows[0];
    if (!item || item.status !== "active") return null;
    return { id: item.id, username: item.username, publicProfileId: item.public_profile_id, displayName: item.display_name || item.username };
  }
  async function resolveTarget(identifier) {
    const value = typeof identifier === "string" ? identifier.trim() : "";
    if (!value || value.length > 100) return null;
    if (UUID4.test(value)) {
      for (const database of Object.values(accountPools2 || {})) {
        if (!database) continue;
        const result2 = await database.query(
          "SELECT u.id FROM public.account_profiles ap JOIN public.users u ON u.id=ap.user_id WHERE ap.public_profile_id=$1 AND u.status='active' LIMIT 1",
          [value]
        );
        if (result2.rowCount) return publicAccount(result2.rows[0].id);
      }
      return null;
    }
    const username = value.replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9._-]{3,50}$/.test(username)) return null;
    const result = await directoryPool2.query(
      "SELECT user_id FROM public.account_directory WHERE username_normalized=$1 AND account_status='active' LIMIT 1",
      [username]
    );
    return result.rows[0] ? publicAccount(result.rows[0].user_id) : null;
  }
  async function lockPeople(client, userIds) {
    const ids = [...new Set(userIds)].sort();
    const locked = await client.query(
      "SELECT user_id,account_status FROM public.account_directory WHERE user_id=ANY($1::uuid[]) ORDER BY user_id FOR UPDATE",
      [ids]
    );
    if (locked.rowCount !== ids.length || locked.rows.some((row) => row.account_status !== "active")) return false;
    return true;
  }
  async function countFriends(client, userId) {
    const result = await client.query(
      "SELECT count(*)::int AS total FROM public.account_friendships WHERE user_low_id=$1 OR user_high_id=$1",
      [userId]
    );
    return Number(result.rows[0]?.total || 0);
  }
  async function hasFriendFeature(userId) {
    const entitlementUserId = await effectiveEntitlementUserId2(userId);
    const route = await directoryPool2.query(
      "SELECT shard_id FROM public.account_directory WHERE user_id=$1 AND account_status='active' LIMIT 1",
      [entitlementUserId]
    );
    const database = accountDatabase(route.rows[0]?.shard_id);
    if (!database) return false;
    const result = await database.query(
      "SELECT EXISTS(SELECT 1 FROM public.subscriptions sub JOIN public.plan_feature_values feature ON feature.plan_id=sub.plan_id AND feature.product_code IN ('CORE','HUB') AND feature.feature_code='social.friends' AND feature.feature_value='true'::jsonb WHERE sub.user_id=$1 AND sub.status='active' AND (sub.current_period_end IS NULL OR sub.current_period_end>NOW()) AND public.subscription_has_valid_entitlement(sub.id)) AS enabled",
      [entitlementUserId]
    );
    return result.rows[0]?.enabled === true;
  }
  async function requireFriendFeature(user, origin) {
    return await hasFriendFeature(user.id) ? null : json2({ error: "friend_feature_not_included", message: "Friend requests and favourites are included with eligible individual plans." }, 403, origin);
  }
  async function overview(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin);
    const featureError = await requireFriendFeature(user, origin);
    if (featureError) return featureError;
    const headers = await refreshUserSession2(req, user);
    const [me2, friendships, incoming, outgoing] = await Promise.all([
      publicAccount(user.id),
      directoryPool2.query("SELECT user_low_id,user_high_id,created_at FROM public.account_friendships WHERE user_low_id=$1 OR user_high_id=$1 ORDER BY created_at DESC", [user.id]),
      directoryPool2.query("SELECT id,requester_user_id,created_at FROM public.account_friend_requests WHERE recipient_user_id=$1 AND status='pending' ORDER BY created_at DESC", [user.id]),
      directoryPool2.query("SELECT id,recipient_user_id,created_at FROM public.account_friend_requests WHERE requester_user_id=$1 AND status='pending' ORDER BY created_at DESC", [user.id])
    ]);
    if (!me2) return json2({ error: "profile_unavailable" }, 503, origin, headers);
    const friendIds = friendships.rows.map((row) => row.user_low_id === user.id ? row.user_high_id : row.user_low_id);
    const [profiles, favouriteRows] = await Promise.all([
      Promise.all(friendIds.map((id) => publicAccount(id))),
      directoryPool2.query("SELECT friend_user_id FROM public.account_friend_favourites WHERE user_id=$1", [user.id])
    ]);
    const favourites = new Set(favouriteRows.rows.map((row) => row.friend_user_id));
    const friends = profiles.filter(Boolean).map((profile) => ({ ...profile, isFavourite: favourites.has(profile.id) }));
    const [incomingProfiles, outgoingProfiles] = await Promise.all([
      Promise.all(incoming.rows.map((row) => publicAccount(row.requester_user_id))),
      Promise.all(outgoing.rows.map((row) => publicAccount(row.recipient_user_id)))
    ]);
    return json2({
      ok: true,
      profile: { id: me2.publicProfileId, displayName: me2.displayName, username: me2.username },
      friendLimit: FRIEND_LIMIT,
      friendCount: friends.length,
      friends,
      incoming: incoming.rows.map((row, index) => ({ id: row.id, createdAt: row.created_at, profile: incomingProfiles[index] })).filter((row) => row.profile),
      outgoing: outgoing.rows.map((row, index) => ({ id: row.id, createdAt: row.created_at, profile: outgoingProfiles[index] })).filter((row) => row.profile)
    }, 200, origin, headers);
  }
  async function updateDisplayName(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin);
    const headers = await refreshUserSession2(req, user);
    const body = await bodyOf2(req);
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (displayName.length > 80) return json2({ error: "invalid_display_name", message: "Your public display name must be 80 characters or fewer." }, 400, origin, headers);
    const route = await directoryPool2.query("SELECT shard_id FROM public.account_directory WHERE user_id=$1 AND account_status='active'", [user.id]);
    const database = accountDatabase(route.rows[0]?.shard_id);
    if (!database) return json2({ error: "profile_unavailable" }, 503, origin, headers);
    const saved = await database.query(
      "UPDATE public.account_profiles SET display_name=$2,updated_at=NOW() WHERE user_id=$1 RETURNING public_profile_id,display_name",
      [user.id, displayName || null]
    );
    if (!saved.rowCount) return json2({ error: "profile_unavailable" }, 503, origin, headers);
    return json2({ ok: true, profile: { id: saved.rows[0].public_profile_id, displayName: saved.rows[0].display_name || user.username } }, 200, origin, headers);
  }
  async function sendRequest(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin);
    const featureError = await requireFriendFeature(user, origin);
    if (featureError) return featureError;
    const headers = await refreshUserSession2(req, user), body = await bodyOf2(req);
    const target = await resolveTarget(body.profileId || body.username);
    if (!target) return json2({ error: "profile_not_found", message: "No active Southstabr profile matched that username or profile ID." }, 404, origin, headers);
    if (target.id === user.id) return json2({ error: "cannot_add_self" }, 409, origin, headers);
    if (!await hasFriendFeature(target.id)) return json2({ error: "recipient_friend_feature_not_included", message: "The other account must have an eligible individual plan to accept a friendship." }, 409, origin, headers);
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      if (!await lockPeople(client, [user.id, target.id])) {
        await client.query("ROLLBACK");
        return json2({ error: "account_unavailable" }, 409, origin, headers);
      }
      if (await countFriends(client, user.id) >= FRIEND_LIMIT) {
        await client.query("ROLLBACK");
        return json2({ error: "friend_limit_reached", friendLimit: FRIEND_LIMIT }, 409, origin, headers);
      }
      const existing = await client.query(
        "SELECT user_low_id,user_high_id FROM public.account_friendships WHERE user_low_id=$1 AND user_high_id=$2 OR user_low_id=$2 AND user_high_id=$1 LIMIT 1",
        user.id < target.id ? [user.id, target.id] : [target.id, user.id]
      );
      if (existing.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "already_friends" }, 409, origin, headers);
      }
      const pending = await client.query(
        "SELECT id,requester_user_id,recipient_user_id FROM public.account_friend_requests WHERE status='pending' AND ((requester_user_id=$1 AND recipient_user_id=$2) OR (requester_user_id=$2 AND recipient_user_id=$1)) LIMIT 1",
        [user.id, target.id]
      );
      if (pending.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: pending.rows[0].recipient_user_id === user.id ? "incoming_request_exists" : "request_already_pending", requestId: pending.rows[0].id }, 409, origin, headers);
      }
      const count = await client.query("SELECT count(*)::int AS total FROM public.account_friend_requests WHERE requester_user_id=$1 AND status='pending'", [user.id]);
      if (Number(count.rows[0]?.total || 0) >= REQUEST_LIMIT) {
        await client.query("ROLLBACK");
        return json2({ error: "pending_request_limit", requestLimit: REQUEST_LIMIT }, 409, origin, headers);
      }
      const recent = await client.query("SELECT count(*)::int AS total FROM public.account_friend_requests WHERE requester_user_id=$1 AND created_at>NOW()-INTERVAL '24 hours'", [user.id]);
      if (Number(recent.rows[0]?.total || 0) >= REQUEST_LIMIT) {
        await client.query("ROLLBACK");
        return json2({ error: "friend_request_rate_limited", requestLimit: REQUEST_LIMIT, windowHours: 24 }, 409, origin, headers);
      }
      const saved = await client.query(
        "INSERT INTO public.account_friend_requests(requester_user_id,recipient_user_id,status) VALUES($1,$2,'pending') RETURNING id,created_at",
        [user.id, target.id]
      );
      await client.query("COMMIT");
      return json2({ ok: true, request: { id: saved.rows[0].id, createdAt: saved.rows[0].created_at, profile: target } }, 201, origin, headers);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      if (error.code === "23505") return json2({ error: "request_already_pending" }, 409, origin, headers);
      throw error;
    } finally {
      client.release();
    }
  }
  async function respondRequest(req, origin, decision) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin);
    const featureError = await requireFriendFeature(user, origin);
    if (featureError) return featureError;
    const headers = await refreshUserSession2(req, user), body = await bodyOf2(req);
    const requestId = typeof body.requestId === "string" ? body.requestId : "";
    if (!UUID4.test(requestId)) return json2({ error: "invalid_request" }, 400, origin, headers);
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      const request = await client.query(
        "SELECT id,requester_user_id,recipient_user_id,status FROM public.account_friend_requests WHERE id=$1 FOR UPDATE",
        [requestId]
      );
      const row = request.rows[0];
      if (!row || row.status !== "pending") {
        await client.query("ROLLBACK");
        return json2({ error: "request_not_pending" }, 409, origin, headers);
      }
      const isRecipient = row.recipient_user_id === user.id, isRequester = row.requester_user_id === user.id;
      if ((decision === "accept" || decision === "decline") && !isRecipient || decision === "cancel" && !isRequester) {
        await client.query("ROLLBACK");
        return json2({ error: "forbidden" }, 403, origin, headers);
      }
      if (decision === "accept") {
        const [requesterEligible, recipientEligible] = await Promise.all([
          hasFriendFeature(row.requester_user_id),
          hasFriendFeature(row.recipient_user_id)
        ]);
        if (!requesterEligible || !recipientEligible) {
          await client.query("ROLLBACK");
          return json2({ error: "friend_feature_not_included", message: "Both accounts must retain an eligible individual plan to confirm a friendship." }, 409, origin, headers);
        }
      }
      if (decision === "accept") {
        if (!await lockPeople(client, [row.requester_user_id, row.recipient_user_id])) {
          await client.query("ROLLBACK");
          return json2({ error: "account_unavailable" }, 409, origin, headers);
        }
        const [requesterCount, recipientCount] = await Promise.all([
          countFriends(client, row.requester_user_id),
          countFriends(client, row.recipient_user_id)
        ]);
        if (requesterCount >= FRIEND_LIMIT || recipientCount >= FRIEND_LIMIT) {
          await client.query("ROLLBACK");
          return json2({ error: "friend_limit_reached", friendLimit: FRIEND_LIMIT, requesterCount, recipientCount }, 409, origin, headers);
        }
        const [low, high] = [row.requester_user_id, row.recipient_user_id].sort();
        await client.query(
          "INSERT INTO public.account_friendships(user_low_id,user_high_id,accepted_request_id) VALUES($1,$2,$3) ON CONFLICT(user_low_id,user_high_id) DO NOTHING",
          [low, high, row.id]
        );
        await client.query(
          "INSERT INTO public.account_friend_favourites(user_id,friend_user_id) VALUES($1,$2),($2,$1) ON CONFLICT DO NOTHING",
          [row.requester_user_id, row.recipient_user_id]
        );
        await client.query("UPDATE public.account_friend_requests SET status='accepted',responded_at=NOW() WHERE id=$1 AND status='pending'", [row.id]);
      } else {
        await client.query("UPDATE public.account_friend_requests SET status=$2,responded_at=NOW() WHERE id=$1 AND status='pending'", [row.id, decision === "decline" ? "declined" : "cancelled"]);
      }
      await client.query("COMMIT");
      return json2({ ok: true, status: decision === "accept" ? "accepted" : decision === "decline" ? "declined" : "cancelled" }, 200, origin, headers);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
  }
  async function setFavourite(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin);
    const featureError = await requireFriendFeature(user, origin);
    if (featureError) return featureError;
    const headers = await refreshUserSession2(req, user), body = await bodyOf2(req);
    const friendId = typeof body.friendUserId === "string" ? body.friendUserId : "";
    if (!UUID4.test(friendId) || friendId === user.id || typeof body.isFavourite !== "boolean") return json2({ error: "invalid_favourite" }, 400, origin, headers);
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      const [low, high] = [user.id, friendId].sort();
      const edge = await client.query("SELECT 1 FROM public.account_friendships WHERE user_low_id=$1 AND user_high_id=$2 LIMIT 1", [low, high]);
      if (!edge.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "friendship_required" }, 409, origin, headers);
      }
      if (body.isFavourite) await client.query("INSERT INTO public.account_friend_favourites(user_id,friend_user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [user.id, friendId]);
      else await client.query("DELETE FROM public.account_friend_favourites WHERE user_id=$1 AND friend_user_id=$2", [user.id, friendId]);
      await client.query("COMMIT");
      return json2({ ok: true, isFavourite: body.isFavourite }, 200, origin, headers);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
  }
  async function removeFriend(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin);
    const featureError = await requireFriendFeature(user, origin);
    if (featureError) return featureError;
    const headers = await refreshUserSession2(req, user), body = await bodyOf2(req);
    const friendId = typeof body.friendUserId === "string" ? body.friendUserId : "";
    if (!UUID4.test(friendId) || friendId === user.id) return json2({ error: "invalid_friend" }, 400, origin, headers);
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      const [low, high] = [user.id, friendId].sort();
      const removed = await client.query("DELETE FROM public.account_friendships WHERE user_low_id=$1 AND user_high_id=$2 RETURNING user_low_id", [low, high]);
      if (!removed.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "friend_not_found" }, 404, origin, headers);
      }
      await client.query("DELETE FROM public.account_friend_favourites WHERE (user_id=$1 AND friend_user_id=$2) OR (user_id=$2 AND friend_user_id=$1)", [user.id, friendId]);
      await client.query("COMMIT");
      return json2({ ok: true, removed: true }, 200, origin, headers);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
  }
  return {
    overview,
    updateDisplayName,
    sendRequest,
    acceptRequest: (req, origin) => respondRequest(req, origin, "accept"),
    declineRequest: (req, origin) => respondRequest(req, origin, "decline"),
    cancelRequest: (req, origin) => respondRequest(req, origin, "cancel"),
    setFavourite,
    removeFriend
  };
}

// modules/area-operations.mjs
var ACCESS_KEY = /^southstabr\.area\.[a-z0-9_]+\.access$/;
var AREA_CODE = /^[A-Z0-9_-]{2,30}$/;
var STATES = /* @__PURE__ */ new Set(["available", "degraded", "maintenance", "offline", "capacity_limited"]);
var isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
var boundedObject = (value, max = 12e3) => isObject(value) && JSON.stringify(value).length <= max;
function policyForState(state, provided) {
  if (provided !== void 0) {
    if (!isObject(provided)) return null;
    const allowed = ["allow_new_sessions", "allow_reads", "allow_writes"];
    if (allowed.some((key) => typeof provided[key] !== "boolean")) return null;
    for (const key of ["max_concurrent_sessions", "requests_per_minute", "writes_per_minute"]) {
      if (provided[key] !== void 0 && (!Number.isInteger(provided[key]) || provided[key] < 0 || provided[key] > 1e6)) return null;
    }
    return provided;
  }
  if (state === "available") return { allow_new_sessions: true, allow_reads: true, allow_writes: true };
  if (state === "degraded") return { allow_new_sessions: true, allow_reads: true, allow_writes: false };
  return { allow_new_sessions: false, allow_reads: false, allow_writes: false };
}
function createAreaOperationsHandlers({ directoryPool: directoryPool2, accountPools: accountPools2, identity: identity2, adminIdentity = identity2, bodyOf: bodyOf2, json: json2 }) {
  async function admin(req, origin) {
    const user = await adminIdentity(req);
    if (!user) return { response: json2({ error: "unauthorized" }, 401, origin) };
    return user.role === "admin" ? { user } : { response: json2({ error: "forbidden", message: "Administrator access is required." }, 403, origin) };
  }
  async function status(_req, origin) {
    try {
      const result = await directoryPool2.query(
        "SELECT access_key,system_code,display_name,operational_state,status_message,reason_code,retry_after,access_policy,state_changed_at FROM public.area_access_registry ORDER BY display_name"
      );
      return json2({ ok: true, areas: result.rows }, 200, origin);
    } catch {
      return json2({ error: "area_status_unavailable", message: "Area availability could not be verified." }, 503, origin);
    }
  }
  async function saveArea(req, origin) {
    const auth = await admin(req, origin);
    if (auth.response) return auth.response;
    const body = await bodyOf2(req, 3e4);
    const systemCode = typeof body.systemCode === "string" ? body.systemCode.trim().toUpperCase() : "";
    const accessKey = typeof body.accessKey === "string" ? body.accessKey.trim() : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 2e3) : "";
    const metadata = body.metadata === void 0 ? {} : body.metadata;
    const entitlementTemplate = body.entitlementTemplate === void 0 ? { capabilities: ["read", "write"], limits: {}, features: {} } : body.entitlementTemplate;
    const state = body.operationalState === void 0 ? "available" : body.operationalState;
    const message = typeof body.statusMessage === "string" ? body.statusMessage.trim().slice(0, 500) : "";
    const reasonCode = typeof body.reasonCode === "string" && /^[a-z0-9_-]{2,40}$/.test(body.reasonCode) ? body.reasonCode : "admin_configuration";
    const retryAfter = body.retryAfter ? new Date(body.retryAfter) : null;
    const policy = policyForState(state, body.accessPolicy);
    if (!AREA_CODE.test(systemCode) || !ACCESS_KEY.test(accessKey) || displayName.length < 2 || displayName.length > 100 || body.description !== void 0 && typeof body.description !== "string" || !boundedObject(metadata) || !boundedObject(entitlementTemplate) || !STATES.has(state) || !policy || retryAfter && Number.isNaN(retryAfter.getTime()) || body.retryAfter !== void 0 && body.retryAfter !== null && !retryAfter) {
      return json2({ error: "invalid_area_configuration", message: "Provide a valid system code, stable access key, name, metadata, entitlement template and operational state." }, 400, origin);
    }
    const targets = accountPools2 ? Object.entries(accountPools2) : [];
    if (targets.length !== 3) return json2({ error: "area_shards_unavailable", message: "All three account shards must be connected before registering or changing an area." }, 503, origin);
    const clients = [], committed = [];
    try {
      for (const [shardId, database] of targets) {
        const client = await database.connect();
        clients.push({ shardId, database, client });
        await client.query("BEGIN");
        const found = await client.query(
          "SELECT id,code,access_key FROM public.systems WHERE code=$1 OR access_key=$2 FOR UPDATE",
          [systemCode, accessKey]
        );
        if (found.rows.length > 1) throw Object.assign(new Error("The system code and access key resolve to different area records."), { code: "area_identity_conflict" });
        const existing = found.rows[0] || null;
        if (existing && existing.code !== systemCode) throw Object.assign(new Error("An access key is already assigned to another area."), { code: "area_key_conflict" });
        if (existing && existing.access_key !== accessKey) throw Object.assign(new Error("An area's access key is immutable after creation. Create a new area with a new key instead."), { code: "area_key_immutable" });
        if (existing) {
          await client.query(
            "UPDATE public.systems SET name=$2,description=$3,area_metadata=$4::jsonb,entitlement_template=$5::jsonb,is_active=TRUE WHERE id=$1",
            [existing.id, displayName, description || null, JSON.stringify(metadata), JSON.stringify(entitlementTemplate)]
          );
        } else {
          await client.query(
            "INSERT INTO public.systems(code,name,description,is_active,access_key,area_metadata,entitlement_template) VALUES($1,$2,$3,TRUE,$4,$5::jsonb,$6::jsonb)",
            [systemCode, displayName, description || null, accessKey, JSON.stringify(metadata), JSON.stringify(entitlementTemplate)]
          );
        }
      }
      for (const entry of clients) {
        await entry.client.query("COMMIT");
        committed.push(entry.shardId);
      }
    } catch (error) {
      for (const entry of clients) if (!committed.includes(entry.shardId)) await entry.client.query("ROLLBACK").catch(() => {
      });
      if (committed.length) {
        await Promise.all(Object.values(accountPools2).map((database) => database.query("UPDATE public.systems SET is_active=FALSE WHERE code=$1", [systemCode]).catch(() => {
        })));
      }
      const code = error.code || "area_save_failed";
      return json2({ error: code, message: error.message || "The area could not be replicated across all account shards." }, code === "area_identity_conflict" || code === "area_key_conflict" || code === "area_key_immutable" ? 409 : 503, origin);
    } finally {
      for (const entry of clients) entry.client.release();
    }
    const directoryClient = await directoryPool2.connect();
    try {
      await directoryClient.query("BEGIN");
      const prior = await directoryClient.query("SELECT operational_state FROM public.area_access_registry WHERE access_key=$1 FOR UPDATE", [accessKey]);
      const saved = await directoryClient.query(
        "INSERT INTO public.area_access_registry(access_key,system_code,display_name,description,metadata,operational_state,status_message,reason_code,retry_after,access_policy,updated_by,updated_at,state_changed_at) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10::jsonb,$11,NOW(),NOW()) ON CONFLICT(access_key) DO UPDATE SET display_name=EXCLUDED.display_name,description=EXCLUDED.description,metadata=EXCLUDED.metadata,operational_state=EXCLUDED.operational_state,status_message=EXCLUDED.status_message,reason_code=EXCLUDED.reason_code,retry_after=EXCLUDED.retry_after,access_policy=EXCLUDED.access_policy,updated_by=EXCLUDED.updated_by,updated_at=NOW(),state_changed_at=CASE WHEN public.area_access_registry.operational_state<>EXCLUDED.operational_state THEN NOW() ELSE public.area_access_registry.state_changed_at END WHERE public.area_access_registry.system_code=EXCLUDED.system_code RETURNING access_key,system_code,display_name,operational_state",
        [accessKey, systemCode, displayName, description || null, JSON.stringify(metadata), state, message || null, reasonCode, retryAfter, JSON.stringify(policy), auth.user.id]
      );
      if (!saved.rowCount) throw Object.assign(new Error("The central area registry has a conflicting system code."), { code: "area_registry_conflict" });
      await directoryClient.query(
        "INSERT INTO public.area_access_audit(access_key,actor_user_id,action,previous_state,new_state,reason_code,details) VALUES($1,$2,'configuration_saved',$3,$4,$5,$6::jsonb)",
        [accessKey, auth.user.id, prior.rows[0]?.operational_state || null, state, reasonCode, JSON.stringify({ systemCode, displayName, metadataKeys: Object.keys(metadata), entitlementKeys: Object.keys(entitlementTemplate) })]
      );
      await directoryClient.query(
        "INSERT INTO public.area_capacity_policies(scope_key,enabled) VALUES($1,FALSE) ON CONFLICT(scope_key) DO NOTHING",
        [accessKey]
      );
      await directoryClient.query("COMMIT");
      return json2({ ok: true, area: saved.rows[0], shards: committed }, 200, origin);
    } catch (error) {
      await directoryClient.query("ROLLBACK").catch(() => {
      });
      return json2({ error: error.code || "area_registry_failed", message: "The area exists on the account shards but the central operations registry could not be saved. Access checks fail closed until this record is repaired." }, 503, origin);
    } finally {
      directoryClient.release();
    }
  }
  async function getCapacityPolicies(req, origin) {
    const auth = await admin(req, origin);
    if (auth.response) return auth.response;
    const result = await directoryPool2.query(
      "SELECT scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,last_triggered_at,last_recovered_at,updated_at FROM public.area_capacity_policies ORDER BY scope_key"
    );
    return json2({ ok: true, policies: result.rows }, 200, origin);
  }
  function validMetricPolicy(value) {
    if (!isObject(value)) return false;
    const allowed = ["requests_per_minute", "active_sessions", "queue_depth", "error_rate_percent"];
    if (Object.keys(value).some((key) => !allowed.includes(key))) return false;
    return allowed.every((key) => value[key] === void 0 || value[key] === null || Number.isFinite(Number(value[key])) && Number(value[key]) >= 0 && Number(value[key]) <= 1e8);
  }
  async function saveCapacityPolicy(req, origin) {
    const auth = await admin(req, origin);
    if (auth.response) return auth.response;
    const body = await bodyOf2(req, 2e4);
    const scopeKey = typeof body.scopeKey === "string" ? body.scopeKey.trim() : "";
    const enabled = body.enabled === true;
    const sampleWindow = Number(body.sampleWindowSeconds);
    const triggerWindows = Number(body.consecutiveTriggerWindows);
    const recoveryWindows = Number(body.consecutiveRecoveryWindows);
    const cooldown = Number(body.cooldownSeconds);
    const targetState = body.targetState || "capacity_limited";
    if (!(scopeKey === "*" || ACCESS_KEY.test(scopeKey)) || typeof body.enabled !== "boolean" || !Number.isInteger(sampleWindow) || sampleWindow < 5 || sampleWindow > 3600 || !Number.isInteger(triggerWindows) || triggerWindows < 1 || triggerWindows > 20 || !Number.isInteger(recoveryWindows) || recoveryWindows < 1 || recoveryWindows > 50 || !Number.isInteger(cooldown) || cooldown < 0 || cooldown > 86400 || !["capacity_limited", "degraded", "maintenance"].includes(targetState) || !validMetricPolicy(body.triggerPolicy) || !validMetricPolicy(body.recoveryPolicy)) {
      return json2({ error: "invalid_capacity_policy", message: "Provide valid scope, metric thresholds, sample window, hysteresis windows, cooldown and target state." }, 400, origin);
    }
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      if (scopeKey !== "*") {
        const area = await client.query("SELECT 1 FROM public.area_access_registry WHERE access_key=$1 LIMIT 1", [scopeKey]);
        if (!area.rowCount) {
          await client.query("ROLLBACK");
          return json2({ error: "area_not_found" }, 404, origin);
        }
      }
      const saved = await client.query(
        "INSERT INTO public.area_capacity_policies(scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,updated_by,updated_at) VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10,NOW()) ON CONFLICT(scope_key) DO UPDATE SET enabled=EXCLUDED.enabled,sample_window_seconds=EXCLUDED.sample_window_seconds,trigger_policy=EXCLUDED.trigger_policy,recovery_policy=EXCLUDED.recovery_policy,consecutive_trigger_windows=EXCLUDED.consecutive_trigger_windows,consecutive_recovery_windows=EXCLUDED.consecutive_recovery_windows,cooldown_seconds=EXCLUDED.cooldown_seconds,target_state=EXCLUDED.target_state,updated_by=EXCLUDED.updated_by,updated_at=NOW() RETURNING scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,updated_at",
        [scopeKey, enabled, sampleWindow, JSON.stringify(body.triggerPolicy), JSON.stringify(body.recoveryPolicy), triggerWindows, recoveryWindows, cooldown, targetState, auth.user.id]
      );
      await client.query(
        "INSERT INTO public.area_access_audit(access_key,actor_user_id,action,reason_code,details) VALUES($1,$2,'capacity_policy_saved','capacity_policy_configuration',$3::jsonb)",
        [scopeKey, auth.user.id, JSON.stringify({ enabled, sampleWindowSeconds: sampleWindow, targetState, consecutiveTriggerWindows: triggerWindows, consecutiveRecoveryWindows: recoveryWindows, cooldownSeconds: cooldown })]
      );
      await client.query("COMMIT");
      return json2({ ok: true, policy: saved.rows[0] }, 200, origin);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      return json2({ error: "capacity_policy_save_failed", message: error.message || "Capacity policy could not be saved." }, 503, origin);
    } finally {
      client.release();
    }
  }
  async function setOperations(req, origin) {
    const auth = await admin(req, origin);
    if (auth.response) return auth.response;
    const body = await bodyOf2(req, 12e3);
    const scope = body.scope === "all" ? "all" : "area";
    const accessKey = typeof body.accessKey === "string" ? body.accessKey.trim() : "";
    const state = body.operationalState;
    const message = typeof body.statusMessage === "string" ? body.statusMessage.trim().slice(0, 500) : "";
    const reasonCode = typeof body.reasonCode === "string" && /^[a-z0-9_-]{2,40}$/.test(body.reasonCode) ? body.reasonCode : scope === "all" ? "capacity_defence" : "admin_operation";
    const retryAfter = body.retryAfter ? new Date(body.retryAfter) : null;
    const policy = policyForState(state, body.accessPolicy);
    if (!STATES.has(state) || !policy || scope === "area" && !ACCESS_KEY.test(accessKey) || retryAfter && Number.isNaN(retryAfter.getTime()) || body.retryAfter !== void 0 && body.retryAfter !== null && !retryAfter) {
      return json2({ error: "invalid_area_operation", message: "Choose a valid area scope, operational state, retry time and access policy." }, 400, origin);
    }
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      const selected = scope === "all" ? await client.query("SELECT access_key,operational_state FROM public.area_access_registry ORDER BY access_key FOR UPDATE") : await client.query("SELECT access_key,operational_state FROM public.area_access_registry WHERE access_key=$1 FOR UPDATE", [accessKey]);
      if (!selected.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "area_not_found" }, 404, origin);
      }
      const changed = [];
      for (const area of selected.rows) {
        const result = await client.query(
          "UPDATE public.area_access_registry SET operational_state=$2,status_message=$3,reason_code=$4,retry_after=$5,access_policy=$6::jsonb,state_changed_at=CASE WHEN operational_state<>$2 THEN NOW() ELSE state_changed_at END,updated_by=$7,updated_at=NOW() WHERE access_key=$1 RETURNING access_key,system_code,display_name,operational_state,status_message,reason_code,retry_after,access_policy,state_changed_at",
          [area.access_key, state, message || null, reasonCode, retryAfter, JSON.stringify(policy), auth.user.id]
        );
        changed.push(result.rows[0]);
        await client.query(
          "INSERT INTO public.area_access_audit(access_key,actor_user_id,action,previous_state,new_state,reason_code,details) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)",
          [area.access_key, auth.user.id, scope === "all" ? "bulk_operational_override" : "operational_override", area.operational_state, state, reasonCode, JSON.stringify({ scope, statusMessage: message, retryAfter: retryAfter?.toISOString() || null, accessPolicy: policy })]
        );
      }
      await client.query("COMMIT");
      return json2({ ok: true, scope, updatedCount: changed.length, areas: changed }, 200, origin);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      return json2({ error: "area_operation_failed", message: error.message || "Area operational state could not be updated." }, 503, origin);
    } finally {
      client.release();
    }
  }
  return { status, saveArea, setOperations, getCapacityPolicies, saveCapacityPolicy };
}

// modules/admin-control.mjs
import { createHash as createHash4, createHmac as createHmac2, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual as timingSafeEqual2 } from "node:crypto";
var COOKIE = "__Host-southstabr-control";
var IDLE_SECONDS = 30 * 60;
var ABSOLUTE_SECONDS = 12 * 60 * 60;
function createAdminControlHandlers(deps) {
  const { directoryPool: directoryPool2, accountPools: accountPools2, bodyOf: bodyOf2, json: json2, passwordMatches: passwordMatches2, AUTH_TOKEN_SECRET: AUTH_TOKEN_SECRET2, clientAddress: clientAddress2, stripeCheckoutAvailable = false } = deps;
  const hash2 = (value) => createHash4("sha256").update(String(value)).digest("hex");
  const encryptionKey = createHash4("sha256").update(String(AUTH_TOKEN_SECRET2 || "")).update(":southstabr-control-mfa:v1").digest();
  function cookieToken(req) {
    const source = String(req.headers.get("cookie") || "");
    const part = source.split(";").map((value) => value.trim()).find((value) => value.startsWith(COOKIE + "="));
    return part ? part.slice(COOKIE.length + 1) : "";
  }
  function cookie(token, maxAge) {
    return COOKIE + "=" + (token || "") + "; Path=/; Max-Age=" + maxAge + "; Secure; HttpOnly; SameSite=None; Partitioned";
  }
  function encryptSecret(secret) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
    return { secret_ciphertext: encrypted.toString("base64url"), secret_iv: iv.toString("base64url"), secret_tag: cipher.getAuthTag().toString("base64url") };
  }
  function decryptSecret(row) {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey, Buffer.from(String(row.secret_iv).trim(), "base64url"));
    decipher.setAuthTag(Buffer.from(String(row.secret_tag).trim(), "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(row.secret_ciphertext, "base64url")), decipher.final()]).toString("utf8");
  }
  function base32Encode(buffer) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, value = 0, output = "";
    for (const byte of buffer) {
      value = value << 8 | byte;
      bits += 8;
      while (bits >= 5) {
        output += alphabet[value >>> bits - 5 & 31];
        bits -= 5;
        value &= (1 << bits) - 1;
      }
    }
    if (bits) output += alphabet[value << 5 - bits & 31];
    return output;
  }
  function base32Decode(input) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, value = 0;
    const bytes = [];
    for (const char of String(input).toUpperCase().replace(/=+$/g, "").replace(/\s/g, "")) {
      const digit = alphabet.indexOf(char);
      if (digit < 0) throw new Error("Invalid MFA secret.");
      value = value << 5 | digit;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes.push(value >>> bits & 255);
        value &= (1 << bits) - 1;
      }
    }
    return Buffer.from(bytes);
  }
  function totp(secret, timestamp = Date.now()) {
    const counter = BigInt(Math.floor(timestamp / 3e4));
    const message = Buffer.alloc(8);
    message.writeBigUInt64BE(counter);
    const digest2 = createHmac2("sha1", base32Decode(secret)).update(message).digest();
    const offset = digest2[digest2.length - 1] & 15;
    const binary = (digest2[offset] & 127) << 24 | (digest2[offset + 1] & 255) << 16 | (digest2[offset + 2] & 255) << 8 | digest2[offset + 3] & 255;
    return String(binary % 1e6).padStart(6, "0");
  }
  function verifyTotp(secret, value) {
    const code = String(value || "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) return false;
    const expected = Buffer.from(code);
    for (const offset of [-3e4, 0, 3e4]) {
      const actual = Buffer.from(totp(secret, Date.now() + offset));
      if (actual.length === expected.length && timingSafeEqual2(actual, expected)) return true;
    }
    return false;
  }
  function requestFingerprints(req) {
    const address = String(clientAddress2?.(req) || "unknown");
    const agent = String(req.headers.get("user-agent") || "unknown").slice(0, 512);
    return { ip: hash2(address), agent: hash2(agent) };
  }
  function attemptKey(username, req) {
    const fingerprints = requestFingerprints(req);
    return hash2("owner-auth:" + String(username || "").toLowerCase().trim() + ":" + fingerprints.ip);
  }
  async function blocked(key) {
    const result = await directoryPool2.query("SELECT blocked_until FROM public.platform_admin_auth_attempts WHERE attempt_key=$1", [key]);
    return Boolean(result.rows[0]?.blocked_until && new Date(result.rows[0].blocked_until).getTime() > Date.now());
  }
  async function failed(key) {
    await directoryPool2.query(
      "INSERT INTO public.platform_admin_auth_attempts(attempt_key,failures,window_started_at,updated_at) VALUES($1,1,NOW(),NOW()) ON CONFLICT(attempt_key) DO UPDATE SET failures=CASE WHEN public.platform_admin_auth_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 1 ELSE public.platform_admin_auth_attempts.failures+1 END,window_started_at=CASE WHEN public.platform_admin_auth_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NOW() ELSE public.platform_admin_auth_attempts.window_started_at END,blocked_until=CASE WHEN (CASE WHEN public.platform_admin_auth_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 1 ELSE public.platform_admin_auth_attempts.failures+1 END)>=5 THEN NOW()+INTERVAL '15 minutes' ELSE NULL END,updated_at=NOW()",
      [key]
    );
  }
  async function success(key) {
    await directoryPool2.query("DELETE FROM public.platform_admin_auth_attempts WHERE attempt_key=$1", [key]);
  }
  async function ownerCandidate(username) {
    const candidates = [];
    for (const [shardId, database] of Object.entries(accountPools2)) {
      const result = await database.query("SELECT id,username,username_normalized,password_hash,role,status FROM public.users WHERE username_normalized=$1 LIMIT 2", [username.toLowerCase()]);
      for (const row of result.rows) candidates.push({ ...row, shardId });
    }
    return candidates;
  }
  async function allAdminCandidates() {
    const candidates = [];
    for (const [shardId, database] of Object.entries(accountPools2)) {
      const result = await database.query("SELECT id,username,username_normalized,password_hash,role,status FROM public.users WHERE role='admin' AND status='active' LIMIT 2");
      for (const row of result.rows) candidates.push({ ...row, shardId });
    }
    return candidates;
  }
  async function readOwner() {
    const result = await directoryPool2.query("SELECT singleton,user_id,shard_id,status,created_at,verified_at FROM public.platform_administrator WHERE singleton=TRUE LIMIT 1");
    return result.rows[0] || null;
  }
  async function status(_req, origin) {
    try {
      const [owner, candidates] = await Promise.all([readOwner(), allAdminCandidates()]);
      return json2({
        ok: true,
        ownerConfigured: Boolean(owner && owner.status === "active"),
        ownerPendingMfa: Boolean(owner && owner.status === "pending_mfa"),
        ownerStatus: owner?.status || "unclaimed",
        eligibleAdminAccounts: candidates.length,
        setupAvailable: !owner && candidates.length === 1,
        databases: { directory: "connected", accounts: { A: "connected", B: "connected", C: "connected" } }
      }, 200, origin);
    } catch {
      return json2({ error: "admin_status_unavailable", message: "Owner setup status could not be verified." }, 503, origin);
    }
  }
  async function bootstrap(req, origin) {
    const body = await bodyOf2(req, 12e3);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json2({ error: "too_many_attempts", message: "Too many owner setup attempts. Try again in 15 minutes." }, 429, origin);
    if (!/^[a-z0-9._-]{3,50}$/.test(username) || password.length < 1 || password.length > 128) {
      await failed(key);
      return json2({ error: "invalid_owner_credentials", message: "The administrator account could not be verified." }, 400, origin);
    }
    const existingOwner = await readOwner();
    if (existingOwner) return json2({ error: "owner_already_claimed", message: "The single administrator slot has already been claimed." }, 409, origin);
    const [matches, allAdmins] = await Promise.all([ownerCandidate(username), allAdminCandidates()]);
    const candidate = matches[0];
    const valid = matches.length === 1 && allAdmins.length === 1 && allAdmins[0].id === candidate?.id && allAdmins[0].shardId === candidate?.shardId && candidate.role === "admin" && candidate.status === "active" && await passwordMatches2(password, candidate.password_hash);
    if (!valid) {
      await failed(key);
      return json2({ error: "owner_account_not_eligible", message: "An active administrator account with these credentials was not found as the only admin account across the three connected account databases. No new account was created." }, 403, origin);
    }
    const secret = base32Encode(randomBytes(20));
    const encrypted = encryptSecret(secret);
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query("SELECT singleton FROM public.platform_administrator WHERE singleton=TRUE FOR UPDATE");
      if (locked.rowCount) {
        await client.query("ROLLBACK");
        return json2({ error: "owner_already_claimed", message: "The single administrator slot has already been claimed." }, 409, origin);
      }
      await client.query("INSERT INTO public.platform_administrator(singleton,user_id,shard_id,status) VALUES(TRUE,$1,$2,'pending_mfa')", [candidate.id, candidate.shardId]);
      await client.query("INSERT INTO public.platform_admin_mfa(user_id,shard_id,secret_ciphertext,secret_iv,secret_tag) VALUES($1,$2,$3,$4,$5)", [candidate.id, candidate.shardId, encrypted.secret_ciphertext, encrypted.secret_iv, encrypted.secret_tag]);
      await client.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,'owner_mfa_enrolment_started','platform_administrator',$1,'Initial single-owner binding', '{}'::jsonb, $2::jsonb, 'success', $3)",
        [candidate.id, JSON.stringify({ status: "pending_mfa", shardId: candidate.shardId }), origin]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
    await success(key);
    const label = encodeURIComponent("Southstabr Control:" + candidate.username);
    const uri = "otpauth://totp/" + label + "?secret=" + secret + "&issuer=Southstabr%20Control&algorithm=SHA1&digits=6&period=30";
    return json2({ ok: true, mfaSetupRequired: true, secret, otpauthUri: uri, message: "Save this authenticator secret. It is shown only during initial owner enrolment." }, 201, origin);
  }
  async function mfaSetup(req, origin) {
    const body = await bodyOf2(req, 8e3);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json2({ error: "too_many_attempts", message: "Too many MFA setup attempts. Try again in 15 minutes." }, 429, origin);
    const owner = await readOwner();
    if (!owner || owner.status !== "pending_mfa") {
      return json2({ error: "owner_setup_unavailable", message: "No pending owner MFA enrolment is available." }, 409, origin);
    }
    const database = accountPools2[owner.shard_id];
    const result = await database.query("SELECT id,username,password_hash,role,status FROM public.users WHERE id=$1 AND username_normalized=$2 LIMIT 1", [owner.user_id, username]);
    const user = result.rows[0];
    const mfa = await directoryPool2.query("SELECT secret_ciphertext,secret_iv,secret_tag FROM public.platform_admin_mfa WHERE user_id=$1 AND shard_id=$2 LIMIT 1", [owner.user_id, owner.shard_id]);
    if (!user || user.role !== "admin" || user.status !== "active" || !await passwordMatches2(password, user.password_hash) || !mfa.rowCount) {
      await failed(key);
      return json2({ error: "owner_setup_invalid", message: "The administrator credentials are invalid." }, 403, origin);
    }
    try {
      const secret = decryptSecret(mfa.rows[0]);
      const label = encodeURIComponent("Southstabr Control:" + user.username);
      const otpauthUri = "otpauth://totp/" + label + "?secret=" + secret + "&issuer=Southstabr%20Control&algorithm=SHA1&digits=6&period=30";
      await success(key);
      return json2({ ok: true, secret, otpauthUri }, 200, origin);
    } catch {
      return json2({ error: "mfa_secret_unavailable" }, 503, origin);
    }
  }
  async function activateMfa(req, origin) {
    const body = await bodyOf2(req, 8e3);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json2({ error: "too_many_attempts", message: "Too many MFA verification attempts. Try again in 15 minutes." }, 429, origin);
    const owner = await readOwner();
    if (!owner || owner.status !== "pending_mfa" || !/^[a-z0-9._-]{3,50}$/.test(username)) {
      await failed(key);
      return json2({ error: "owner_setup_unavailable", message: "No pending owner MFA enrolment is available." }, 409, origin);
    }
    const database = accountPools2[owner.shard_id];
    const result = await database.query("SELECT id,username,password_hash,role,status FROM public.users WHERE id=$1 AND username_normalized=$2 LIMIT 1", [owner.user_id, username]);
    const user = result.rows[0];
    const mfa = await directoryPool2.query("SELECT secret_ciphertext,secret_iv,secret_tag FROM public.platform_admin_mfa WHERE user_id=$1 AND shard_id=$2 LIMIT 1", [owner.user_id, owner.shard_id]);
    if (!user || user.role !== "admin" || user.status !== "active" || !await passwordMatches2(password, user.password_hash) || !mfa.rowCount) {
      await failed(key);
      return json2({ error: "owner_setup_invalid", message: "The administrator credentials or MFA setup are invalid." }, 403, origin);
    }
    let secret = "";
    try {
      secret = decryptSecret(mfa.rows[0]);
    } catch {
      return json2({ error: "mfa_secret_unavailable" }, 503, origin);
    }
    if (!verifyTotp(secret, body.code)) {
      await failed(key);
      return json2({ error: "invalid_mfa_code", message: "The authenticator code is invalid or expired." }, 401, origin);
    }
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE public.platform_admin_mfa SET enabled_at=NOW(),updated_at=NOW() WHERE user_id=$1 AND shard_id=$2 AND enabled_at IS NULL", [owner.user_id, owner.shard_id]);
      await client.query("UPDATE public.platform_administrator SET status='active',verified_at=NOW() WHERE singleton=TRUE AND user_id=$1 AND shard_id=$2 AND status='pending_mfa'", [owner.user_id, owner.shard_id]);
      await client.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,'owner_mfa_activated','platform_administrator',$1,'Initial owner MFA verification', $2::jsonb, $3::jsonb, 'success', $4)",
        [owner.user_id, JSON.stringify({ status: "pending_mfa" }), JSON.stringify({ status: "active", mfa: "enabled" }), origin]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
    await success(key);
    return json2({ ok: true, ownerActivated: true, message: "Owner identity and MFA are active. Sign in with your password and authenticator code." }, 200, origin);
  }
  async function identity2(req) {
    const token = cookieToken(req);
    if (!token || token.length < 40) return null;
    const result = await directoryPool2.query(
      "SELECT s.id AS session_id,s.user_id,s.shard_id,a.status AS owner_status FROM public.platform_admin_sessions s JOIN public.platform_administrator a ON a.singleton=TRUE AND a.user_id=s.user_id AND a.shard_id=s.shard_id JOIN public.platform_admin_mfa m ON m.user_id=s.user_id AND m.shard_id=s.shard_id AND m.enabled_at IS NOT NULL WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.idle_expires_at>NOW() AND s.absolute_expires_at>NOW() AND a.status='active' LIMIT 1",
      [hash2(token)]
    );
    const session = result.rows[0];
    if (!session) return null;
    const database = accountPools2[session.shard_id];
    if (!database) return null;
    const account = await database.query("SELECT id,username,role,status FROM public.users WHERE id=$1 LIMIT 1", [session.user_id]);
    const user = account.rows[0];
    if (!user || user.role !== "admin" || user.status !== "active") return null;
    await directoryPool2.query("UPDATE public.platform_admin_sessions SET last_seen_at=NOW(),idle_expires_at=LEAST(NOW()+INTERVAL '30 minutes',absolute_expires_at) WHERE id=$1 AND revoked_at IS NULL", [session.session_id]);
    return { id: user.id, username: user.username, role: "admin", shardId: session.shard_id, adminSessionId: session.session_id };
  }
  async function login2(req, origin) {
    const body = await bodyOf2(req, 8e3);
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const key = attemptKey(username, req);
    if (await blocked(key)) return json2({ error: "too_many_attempts", message: "Too many administrator sign-in attempts. Try again in 15 minutes." }, 429, origin);
    const owner = await readOwner();
    if (!owner || owner.status !== "active" || !/^[a-z0-9._-]{3,50}$/.test(username)) {
      await failed(key);
      return json2({ error: "invalid_owner_credentials", message: "Administrator credentials or authenticator code are invalid." }, 401, origin);
    }
    const database = accountPools2[owner.shard_id];
    const result = await database.query("SELECT id,username,password_hash,role,status FROM public.users WHERE id=$1 AND username_normalized=$2 LIMIT 1", [owner.user_id, username]);
    const user = result.rows[0];
    const mfa = await directoryPool2.query("SELECT secret_ciphertext,secret_iv,secret_tag,enabled_at FROM public.platform_admin_mfa WHERE user_id=$1 AND shard_id=$2 LIMIT 1", [owner.user_id, owner.shard_id]);
    const validPassword = Boolean(user && user.role === "admin" && user.status === "active") && await passwordMatches2(password, user?.password_hash || "");
    let validCode = false;
    if (validPassword && mfa.rows[0]?.enabled_at) {
      try {
        validCode = verifyTotp(decryptSecret(mfa.rows[0]), body.code);
      } catch {
        validCode = false;
      }
    }
    if (!validPassword || !validCode) {
      await failed(key);
      return json2({ error: "invalid_owner_credentials", message: "Administrator credentials or authenticator code are invalid." }, 401, origin);
    }
    const token = randomBytes(32).toString("base64url");
    const fingerprints = requestFingerprints(req);
    const client = await directoryPool2.connect();
    try {
      await client.query("BEGIN");
      const ownerLock = await client.query(
        "SELECT singleton,user_id,shard_id,status FROM public.platform_administrator WHERE singleton=TRUE FOR UPDATE"
      );
      const lockedOwner = ownerLock.rows[0];
      if (!lockedOwner || lockedOwner.status !== "active" || lockedOwner.user_id !== user.id || lockedOwner.shard_id !== owner.shard_id) {
        await client.query("ROLLBACK");
        return json2({ error: "owner_configuration_changed", message: "The owner configuration changed. Refresh the sign-in page and try again." }, 409, origin);
      }
      const activeSession = await client.query(
        "SELECT id FROM public.platform_admin_sessions WHERE user_id=$1 AND shard_id=$2 AND revoked_at IS NULL AND idle_expires_at>NOW() AND absolute_expires_at>NOW() LIMIT 1 FOR UPDATE",
        [user.id, owner.shard_id]
      );
      if (activeSession.rowCount) {
        await client.query("ROLLBACK");
        return json2({
          error: "owner_session_in_use",
          message: "The administrator account is already active on another session. Use LOG OUT on the active session before signing in here."
        }, 409, origin);
      }
      await client.query(
        "INSERT INTO public.platform_admin_sessions(token_hash,user_id,shard_id,idle_expires_at,absolute_expires_at,mfa_verified_at,ip_hash,user_agent_hash) VALUES($1,$2,$3,NOW()+INTERVAL '30 minutes',NOW()+INTERVAL '12 hours',NOW(),$4,$5)",
        [hash2(token), user.id, owner.shard_id, fingerprints.ip, fingerprints.agent]
      );
      await client.query(
        "INSERT INTO public.platform_admin_audit(actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin) VALUES($1,'owner_signed_in','platform_administrator',$1,'Owner sign-in with MFA', '{}'::jsonb, $2::jsonb, 'success', $3)",
        [user.id, JSON.stringify({ shardId: owner.shard_id, mfa: "verified" }), origin]
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
    await success(key);
    return json2({ ok: true, user: { username: user.username, role: "admin" }, expiresIn: ABSOLUTE_SECONDS }, 200, origin, { "Set-Cookie": cookie(token, ABSOLUTE_SECONDS) });
  }
  async function me2(req, origin) {
    const user = await identity2(req);
    if (!user) return json2({ error: "unauthorized" }, 401, origin, { "Set-Cookie": cookie("", 0) });
    return json2({ ok: true, user: { username: user.username, role: user.role, shardId: user.shardId } }, 200, origin);
  }
  async function logout2(req, origin) {
    const token = cookieToken(req);
    if (token) await directoryPool2.query("UPDATE public.platform_admin_sessions SET revoked_at=NOW() WHERE token_hash=$1 AND revoked_at IS NULL", [hash2(token)]);
    return json2({ ok: true }, 200, origin, { "Set-Cookie": cookie("", 0) });
  }
  async function requireOwner(req, origin) {
    const user = await identity2(req);
    return user || { response: json2({ error: "admin_unauthorized", message: "An active owner session with verified MFA is required." }, 401, origin) };
  }
  async function overview(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const safe = async (task) => {
      try {
        return await task();
      } catch {
        return null;
      }
    };
    const directory = await safe(async () => {
      const result = await directoryPool2.query(
        "SELECT (SELECT count(*)::int FROM public.account_directory WHERE account_status<>'deleted') AS mapped_accounts,(SELECT count(*)::int FROM public.account_directory WHERE account_status='active') AS active_accounts,(SELECT count(*)::int FROM public.shard_registry WHERE enabled=TRUE) AS active_shards,(SELECT count(*)::int FROM public.payment_directory) AS routed_payments,(SELECT count(*)::int FROM public.invitation_directory) AS invitations,(SELECT count(*)::int FROM public.area_access_registry) AS registered_areas,(SELECT count(*)::int FROM public.platform_admin_audit) AS audit_events"
      );
      const shards = await directoryPool2.query("SELECT shard_id,enabled,account_count,reserved_count,max_accounts,max_pending_reservations,connection_limit,updated_at FROM public.shard_registry ORDER BY shard_id");
      return { state: "connected", metrics: result.rows[0], shards: shards.rows };
    });
    const shardResults = await Promise.all(Object.entries(accountPools2).map(async ([shardId, database]) => {
      const data = await safe(async () => {
        const result = await database.query(
          "SELECT (SELECT count(*)::int FROM public.users) AS total_users,(SELECT count(*)::int FROM public.users WHERE status='active') AS active_users,(SELECT count(*)::int FROM public.users WHERE role='admin') AS admin_users,(SELECT count(*)::int FROM public.subscriptions WHERE status='active') AS active_subscriptions,(SELECT count(*)::int FROM public.account_occurrence_contests WHERE status='pending') AS pending_contests,(SELECT count(*)::int FROM public.account_occurrences) AS occurrences,(SELECT count(*)::int FROM public.account_charges WHERE status IN ('draft','awaiting_payment','manual_review','overdue')) AS open_charges,(SELECT count(*)::int FROM public.payments) AS payment_records"
        );
        return { state: "connected", ...result.rows[0] };
      });
      return [shardId, data || { state: "unavailable" }];
    }));
    return json2({ ok: true, owner: { username: auth.username, shardId: auth.shardId }, databases: { directory: directory || { state: "unavailable" }, accounts: Object.fromEntries(shardResults) } }, 200, origin);
  }
  async function contests(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const statusParam = new URL(req.url).searchParams.get("status") || "pending";
    const statuses = ["pending", "accepted", "rejected", "withdrawn"];
    const status2 = statuses.includes(statusParam) ? statusParam : "pending";
    const rows = await Promise.all(Object.entries(accountPools2).map(async ([shardId, database]) => {
      const result = await database.query(
        "SELECT c.id,c.occurrence_id,c.owner_user_id,c.submitted_by_user_id,c.reason,c.status,c.resolution_note,c.submitted_at,c.reviewed_at,o.occurrence_number,o.occurrence_type,o.status AS occurrence_status,o.detected_at,o.context,o.review_note,COALESCE(p.display_name,u.username,'Account') AS account_display_name,u.username AS account_username,COALESCE(su.username,'Account') AS submitted_by_username FROM public.account_occurrence_contests c JOIN public.account_occurrences o ON o.id=c.occurrence_id AND o.owner_user_id=c.owner_user_id LEFT JOIN public.users u ON u.id=c.owner_user_id LEFT JOIN public.account_profiles p ON p.user_id=u.id LEFT JOIN public.users su ON su.id=c.submitted_by_user_id WHERE c.status=$1 ORDER BY c.submitted_at DESC LIMIT 100",
        [status2]
      );
      return result.rows.map((row) => ({ ...row, shardId }));
    }));
    const items = rows.flat().sort((a2, b2) => new Date(b2.submitted_at).getTime() - new Date(a2.submitted_at).getTime()).slice(0, 200);
    return json2({ ok: true, status: status2, total: items.length, contests: items }, 200, origin);
  }
  async function accounts(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const url = new URL(req.url);
    const query = String(url.searchParams.get("q") || "").trim().slice(0, 80);
    const statusFilter = String(url.searchParams.get("status") || "").trim();
    const results = await Promise.all(Object.entries(accountPools2).map(async ([shardId, database]) => {
      const result = await database.query(
        "SELECT u.id,u.username,u.role,u.status,u.account_type,u.created_at,u.last_login_at,p.display_name,(SELECT count(*)::int FROM public.subscriptions s WHERE s.user_id=u.id AND s.status='active' AND s.current_period_end>NOW()) AS active_subscriptions FROM public.users u LEFT JOIN public.account_profiles p ON p.user_id=u.id WHERE ($1='' OR u.username ILIKE '%'||$1||'%' OR COALESCE(p.display_name,'') ILIKE '%'||$1||'%') AND ($2='' OR u.status=$2) ORDER BY u.created_at DESC LIMIT 100",
        [query, statusFilter]
      );
      return result.rows.map((row) => ({ ...row, shardId }));
    }));
    const rows = results.flat().sort((a2, b2) => new Date(b2.created_at) - new Date(a2.created_at)).slice(0, 200);
    return json2({ ok: true, total: rows.length, accounts: rows }, 200, origin);
  }
  async function plans2(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const database = accountPools2.A;
    const result = await database.query(
      "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active,p.is_purchasable,p.family_seats,p.sort_order,p.billing_mode,p.stripe_price_id,p.stripe_recurring_price_id,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'name',s.name,'accessKey',pae.access_key,'entitlements',pae.entitlements) ORDER BY s.code) FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE),'[]'::jsonb) AS areas FROM public.plans p ORDER BY p.sort_order,p.billing_interval"
    );
    return json2({ ok: true, plans: result.rows, sourceShard: "A" }, 200, origin);
  }
  async function areas(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const [registry, capacity] = await Promise.all([
      directoryPool2.query("SELECT access_key,system_code,display_name,description,operational_state,status_message,reason_code,retry_after,access_policy,updated_at,state_changed_at FROM public.area_access_registry ORDER BY display_name"),
      directoryPool2.query("SELECT scope_key,enabled,sample_window_seconds,trigger_policy,recovery_policy,consecutive_trigger_windows,consecutive_recovery_windows,cooldown_seconds,target_state,last_triggered_at,last_recovered_at,updated_at FROM public.area_capacity_policies ORDER BY scope_key")
    ]);
    const shardSystems = await Promise.all(Object.entries(accountPools2).map(async ([shardId, database]) => {
      const result = await database.query("SELECT code,name,access_key,is_active,description FROM public.systems ORDER BY name");
      return [shardId, result.rows];
    }));
    return json2({ ok: true, areas: registry.rows, capacityPolicies: capacity.rows, shardSystems: Object.fromEntries(shardSystems) }, 200, origin);
  }
  async function commercial(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const shards = await Promise.all(Object.entries(accountPools2).map(async ([shardId, database]) => {
      const [subscriptions, changes, charges, payments, signals, occurrences, restrictions, policies, enforcement, sessions] = await Promise.all([
        database.query("SELECT s.id,s.user_id,s.plan_id,s.status,s.price_cents,s.currency,s.current_period_start,s.current_period_end,s.billing_day,s.billing_timezone,s.next_billing_at,s.billing_mode,s.provider_subscription_id,p.name AS plan_name,u.username FROM public.subscriptions s JOIN public.plans p ON p.id=s.plan_id JOIN public.users u ON u.id=s.user_id ORDER BY s.created_at DESC LIMIT 150"),
        database.query("SELECT r.id,r.user_id,r.current_subscription_id,r.requested_plan_id,r.status,r.fee_amount_cents,r.fee_currency,r.initial_plan_amount_cents,r.initial_total_amount_cents,r.billing_day,r.billing_timezone,r.first_recurring_at,r.created_at,r.completed_at,p.name AS requested_plan_name,u.username FROM public.plan_change_requests r JOIN public.plans p ON p.id=r.requested_plan_id JOIN public.users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 150"),
        database.query("SELECT c.id,c.owner_user_id,c.charge_type,c.status,c.amount_cents,c.currency,c.provider,c.provider_order_id,c.checkout_url,c.created_at,c.paid_at,c.related_occurrence_id,c.metadata,u.username FROM public.account_charges c JOIN public.users u ON u.id=c.owner_user_id ORDER BY c.created_at DESC LIMIT 200"),
        database.query("SELECT pay.id,pay.user_id,pay.subscription_id,pay.provider,pay.provider_payment_id,pay.provider_invoice_id,pay.provider_order_id,pay.amount_cents,pay.currency,pay.status,pay.due_at,pay.paid_at,pay.payment_confirmed_at,pay.created_at,pay.provider_receipt_url,u.username FROM public.payments pay JOIN public.users u ON u.id=pay.user_id ORDER BY pay.created_at DESC LIMIT 200"),
        database.query("SELECT e.id,e.owner_user_id,e.user_id,e.session_id,e.signal_fingerprint,e.review_status,e.signal_count,e.created_at,e.last_seen_at,e.context,u.username FROM public.account_session_events e LEFT JOIN public.users u ON u.id=e.owner_user_id WHERE e.event_type='concurrent_write_detected' ORDER BY e.last_seen_at DESC LIMIT 150"),
        database.query("SELECT o.id,o.owner_user_id,o.related_user_id,o.occurrence_number,o.occurrence_type,o.status,o.detected_at,o.resolved_at,o.review_note,o.context,u.username,c.id AS charge_id,c.status AS charge_status,c.amount_cents AS charge_amount_cents,c.currency AS charge_currency FROM public.account_occurrences o LEFT JOIN public.users u ON u.id=o.owner_user_id LEFT JOIN LATERAL (SELECT id,status,amount_cents,currency FROM public.account_charges WHERE related_occurrence_id=o.id AND charge_type='penalty' ORDER BY created_at DESC LIMIT 1) c ON TRUE ORDER BY o.detected_at DESC LIMIT 150"),
        database.query("SELECT id,owner_user_id,source_occurrence_id,restriction_type,state,CASE WHEN state='active' AND expires_at IS NOT NULL AND expires_at<=NOW() THEN 'expired' ELSE state END AS effective_state,applied_at,expires_at,lifted_at FROM public.account_access_restrictions ORDER BY applied_at DESC LIMIT 150"),
        database.query("SELECT id,policy_code,version,currency,enabled,policy_document_url,published_at,effective_at,created_at,updated_at FROM public.commercial_policies ORDER BY created_at DESC LIMIT 100"),
        database.query("SELECT config_key,stage_2_gap_seconds,stage_3_gap_seconds,stage_4_gap_seconds,policy_document_url,effective_at,approved_by,updated_at FROM public.commercial_enforcement_config WHERE config_key='default' LIMIT 1"),
        database.query("SELECT s.id AS session_id,s.user_id,u.username,u.account_type,s.created_at,s.last_seen_at,s.expires_at,m.owner_user_id AS family_owner_user_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id LEFT JOIN public.account_memberships m ON m.member_user_id=s.user_id AND m.status='active' WHERE s.revoked_at IS NULL AND s.expires_at>NOW() ORDER BY s.last_seen_at DESC NULLS LAST LIMIT 250")
      ]);
      return { shardId, subscriptions: subscriptions.rows, planChanges: changes.rows, charges: charges.rows, payments: payments.rows, signals: signals.rows, occurrences: occurrences.rows, restrictions: restrictions.rows, policies: policies.rows, enforcement: enforcement.rows[0] || null, sessions: sessions.rows };
    }));
    const all = (key) => shards.flatMap((shard) => shard[key].map((row) => ({ ...row, shardId: shard.shardId })));
    const sortDate = (key) => (a2, b2) => new Date(b2[key] || 0) - new Date(a2[key] || 0);
    return json2({
      ok: true,
      owner: { username: auth.username, shardId: auth.shardId },
      subscriptions: all("subscriptions").sort(sortDate("current_period_start")),
      planChanges: all("planChanges").sort(sortDate("created_at")),
      charges: all("charges").sort(sortDate("created_at")),
      payments: all("payments").sort(sortDate("created_at")),
      signals: all("signals").sort(sortDate("last_seen_at")),
      occurrences: all("occurrences").sort(sortDate("detected_at")),
      restrictions: all("restrictions").sort(sortDate("applied_at")),
      policies: all("policies").sort(sortDate("created_at")),
      enforcement: shards.map((shard) => ({ shardId: shard.shardId, ...shard.enforcement || {} })),
      sessions: all("sessions").sort(sortDate("last_seen_at")),
      stripeCheckoutAvailable: Boolean(stripeCheckoutAvailable)
    }, 200, origin);
  }
  async function audit(req, origin) {
    const auth = await requireOwner(req, origin);
    if (auth.response) return auth.response;
    const result = await directoryPool2.query("SELECT id,actor_user_id,operation_type,entity_type,entity_id,reason,before_state,after_state,result,origin,batch_id,created_at FROM public.platform_admin_audit ORDER BY created_at DESC LIMIT 200");
    return json2({ ok: true, events: result.rows }, 200, origin);
  }
  return { status, bootstrap, mfaSetup, activateMfa, login: login2, me: me2, logout: logout2, identity: identity2, overview, contests, accounts, plans: plans2, areas, commercial, audit };
}

// modules/account-directory-sync.mjs
var DIRECTORY_STATUSES = /* @__PURE__ */ new Set(["pending", "active", "blocked", "deletion_pending", "deleted"]);
function directoryStatusFromAccountStatus(value) {
  const status = String(value || "").trim().toLowerCase();
  if (DIRECTORY_STATUSES.has(status)) return status;
  if (status === "suspended" || status === "disabled") return "blocked";
  return "blocked";
}
function createAccountDirectorySynchronizer({ directoryPool: directoryPool2, accountPools: accountPools2 }) {
  if (!directoryPool2 || !accountPools2) throw new TypeError("Directory and account database pools are required.");
  async function ensureAccountDirectoryMapping2(userId, shardId) {
    const database = accountPools2[shardId];
    if (!database) throw new Error("The account shard for this session is not configured.");
    const source = await database.query(
      "SELECT username_normalized,status FROM public.users WHERE id=$1 LIMIT 1",
      [userId]
    );
    const account = source.rows[0];
    if (!account) throw new Error("The signed-in account could not be found in its assigned shard.");
    const username = String(account.username_normalized || "").trim().toLowerCase();
    if (!username) throw new Error("The account has no valid central routing identifier.");
    const sourceStatus = directoryStatusFromAccountStatus(account.status);
    const client = await directoryPool2.connect();
    let created = false;
    let accountStatus = sourceStatus;
    try {
      await client.query("BEGIN");
      const shard = await client.query(
        "SELECT shard_id FROM public.shard_registry WHERE shard_id=$1 FOR UPDATE",
        [shardId]
      );
      if (!shard.rowCount) throw new Error("The assigned account shard is not registered in DIRECTORY.");
      let mapping = await client.query(
        "SELECT shard_id,account_status,username_normalized FROM public.account_directory WHERE user_id=$1 FOR UPDATE",
        [userId]
      );
      if (mapping.rowCount) {
        const current = mapping.rows[0];
        if (current.shard_id !== shardId) {
          throw new Error("The central account route points to a different shard. Sign-in was stopped safely.");
        }
        accountStatus = current.account_status;
        if (current.username_normalized !== username) {
          await client.query(
            "UPDATE public.account_directory SET username_normalized=$2,updated_at=NOW() WHERE user_id=$1",
            [userId, username]
          );
        }
      } else {
        const inserted = await client.query(
          "INSERT INTO public.account_directory(user_id,username_normalized,shard_id,account_status) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO NOTHING RETURNING user_id,account_status",
          [userId, username, shardId, sourceStatus]
        );
        if (inserted.rowCount) {
          created = true;
          accountStatus = inserted.rows[0].account_status;
          await client.query(
            "UPDATE public.shard_registry SET account_count=account_count+1,updated_at=NOW() WHERE shard_id=$1",
            [shardId]
          );
        } else {
          mapping = await client.query(
            "SELECT shard_id,account_status,username_normalized FROM public.account_directory WHERE user_id=$1 FOR UPDATE",
            [userId]
          );
          if (!mapping.rowCount || mapping.rows[0].shard_id !== shardId) {
            throw new Error("A conflicting central account route already exists. Sign-in was stopped safely.");
          }
          accountStatus = mapping.rows[0].account_status;
          if (mapping.rows[0].username_normalized !== username) {
            await client.query(
              "UPDATE public.account_directory SET username_normalized=$2,updated_at=NOW() WHERE user_id=$1",
              [userId, username]
            );
          }
        }
      }
      await client.query("COMMIT");
      return { shardId, accountStatus, created };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw error;
    } finally {
      client.release();
    }
  }
  return { ensureAccountDirectoryMapping: ensureAccountDirectoryMapping2 };
}

// index.mjs
var scrypt = promisify(scryptCallback);
var accountContext = new AsyncLocalStorage();
function createDatabasePool(connectionString, label) {
  if (!connectionString) throw new Error(label + " database connection is not configured.");
  const database = new On({ connectionString: pooledNeonConnectionString(connectionString, label), max: 5, idleTimeoutMillis: 1e4, connectionTimeoutMillis: 8e3 });
  database.on("error", (error) => console.error("[southstabr-core-api] " + label + " database client error", error.message));
  return database;
}
var accountPools = Object.freeze({
  A: createDatabasePool(process.env.ACCOUNTS_A_DATABASE_URL || process.env.DATABASE_URL, "ACCOUNTS A"),
  B: createDatabasePool(process.env.ACCOUNTS_B_DATABASE_URL, "ACCOUNTS B"),
  C: createDatabasePool(process.env.ACCOUNTS_C_DATABASE_URL, "ACCOUNTS C")
});
var directoryPool = createDatabasePool(process.env.DIRECTORY_DATABASE_URL, "DIRECTORY");
var { ensureAccountDirectoryMapping } = createAccountDirectorySynchronizer({ directoryPool, accountPools });
var pool = new Proxy(/* @__PURE__ */ Object.create(null), {
  get(_target, property) {
    const shardId = accountContext.getStore()?.shardId || "A";
    const database = accountPools[shardId] || accountPools.A;
    const value = Reflect.get(database, property, database);
    return typeof value === "function" ? value.bind(database) : value;
  }
});
var ALLOWED_ORIGIN = "https://southstabr.github.io";
var ALLOWED_ORIGINS = /* @__PURE__ */ new Set([ALLOWED_ORIGIN]);
var OWNER_ONLY_COMMERCIAL_PATHS = /* @__PURE__ */ new Set([
  "/commercial/occurrences/review",
  "/commercial/occurrences/void",
  "/commercial/contests/review",
  "/commercial/enforcement/config/publish",
  "/commercial/penalties/create",
  "/commercial/penalties/retry",
  "/commercial/policies/publish",
  "/commercial/plans/availability",
  "/commercial/plans/save",
  "/commercial/areas/save",
  "/commercial/areas/operations",
  "/commercial/areas/capacity",
  "/commercial/areas/capacity/save"
]);
var SESSION_DAYS = 30;
var SESSION_ABSOLUTE_DAYS = 90;
var SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
var PENDING_SESSION_MAX_AGE = 48 * 60 * 60;
var STRIPE_PAYMENT_LINK = process.env.STRIPE_PAYMENT_LINK || "";
var STRIPE_PAYMENT_LINK_ID = process.env.STRIPE_PAYMENT_LINK_ID || "";
var STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
var STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "";
var STRIPE_PAYMENT_LINKS = parseStripePaymentLinks(process.env.STRIPE_PAYMENT_LINKS || "");
var STRIPE_API_CONFIGURED = /^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(STRIPE_SECRET_KEY);
var STRIPE_PAYMENT_LINKS_CONFIGURED = hasCompleteStripePaymentLinks(
  STRIPE_PAYMENT_LINKS,
  STRIPE_PAYMENT_LINK,
  STRIPE_PAYMENT_LINK_ID
);
var STRIPE_LEGACY_LINK_VALID = typeof STRIPE_PAYMENT_LINK === "string" && /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+(?:\?.*)?$/.test(STRIPE_PAYMENT_LINK) && /^plink_[A-Za-z0-9]+$/.test(STRIPE_PAYMENT_LINK_ID || "");
var STRIPE_STATIC_CHECKOUT_READY = STRIPE_LEGACY_LINK_VALID || Object.keys(STRIPE_PAYMENT_LINKS).length > 0;
var AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "";
var FINANCE_TOKEN_LIFETIME_SECONDS = 120;
function json(body, status = 200, origin = null, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin"
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Device-ID";
    headers["Access-Control-Max-Age"] = "600";
  }
  for (const [name, value] of Object.entries(extraHeaders)) {
    if (typeof value === "string") headers[name] = value;
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function originOf(req) {
  const origin = req.headers.get("origin");
  return origin && ALLOWED_ORIGINS.has(origin) ? origin : null;
}
function usernameOf(value) {
  return typeof value === "string" ? value.trim() : "";
}
async function bodyOf(req, maxLength = 1e4) {
  if (!(req.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    throw Object.assign(new Error("Content-Type must be application/json."), { status: 415 });
  }
  const raw = await req.text();
  if (raw.length > maxLength) throw Object.assign(new Error("Request body is too large."), { status: 413 });
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Invalid JSON body."), { status: 400 });
  }
}
async function passwordHash(password) {
  const salt = randomBytes2(16);
  const derived = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return "scrypt$32768$8$1$" + salt.toString("hex") + "$" + Buffer.from(derived).toString("hex");
}
async function passwordMatches(password, stored) {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, n, r, p, salt, hash2] = parts;
    const expected = Buffer.from(hash2, "hex");
    const actual = Buffer.from(await scrypt(password, Buffer.from(salt, "hex"), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: 64 * 1024 * 1024
    }));
    return actual.length === expected.length && timingSafeEqual3(actual, expected);
  } catch {
    return false;
  }
}
var DUMMY_PASSWORD_HASH = "scrypt$32768$8$1$2e8ae4ecf79aedd5fd757d01d24ddc73$0684431ddb428d4a013090296eca53423f78cce0bddaa15222888e00f4dbf2f673c075e2693cc554722c9882d779f30f035a47c5dc650aa10402773b618505a9";
var digest = (value) => createHash5("sha256").update(value).digest("hex");
function bearer(req) {
  const match = /^Bearer ([A-Za-z0-9_.-]{40,2048})$/.exec(req.headers.get("authorization") || "");
  return match ? match[1] : null;
}
function sessionToken(req) {
  return bearer(req) || readSessionCookie(req.headers.get("cookie") || "");
}
function currentShardId() {
  return accountContext.getStore()?.shardId || "A";
}
function sessionDeviceContext(req) {
  const userAgent = String(req?.headers?.get("user-agent") || "").slice(0, 512);
  const address = clientAddress(req);
  return {
    deviceKeyHash: deviceIdentityKey(req?.headers?.get("x-device-id")),
    userAgentHash: digest(userAgent || "unknown"),
    clientIpHash: digest(address)
  };
}
async function reserveRegistrationShard(username) {
  const normalized = String(username || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,50}$/.test(normalized)) return { shardId: "A", reservationId: null };
  const client = await directoryPool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('account-reservation'))", [normalized]);
    const existingAccount = await client.query(
      "SELECT shard_id FROM public.account_directory WHERE username_normalized=$1 AND account_status<>'deleted' LIMIT 1",
      [normalized]
    );
    if (existingAccount.rowCount) {
      await client.query("COMMIT");
      return { shardId: existingAccount.rows[0].shard_id, reservationId: null };
    }
    const existing = await client.query(
      "SELECT reservation_id,shard_id,reservation_status,expires_at FROM public.shard_reservations WHERE username_normalized=$1 FOR UPDATE",
      [normalized]
    );
    const row = existing.rows[0];
    if (row?.reservation_status === "pending" && new Date(row.expires_at).getTime() > Date.now()) {
      await client.query("COMMIT");
      return { shardId: row.shard_id, reservationId: row.reservation_id };
    }
    if (row?.reservation_status === "pending") {
      await client.query("UPDATE public.shard_reservations SET reservation_status='expired' WHERE reservation_id=$1", [row.reservation_id]);
    }
    const candidate = await client.query(
      "SELECT shard_id FROM (SELECT s.shard_id,s.account_count,s.weight,s.max_accounts,s.max_pending_reservations,(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=s.shard_id AND r.reservation_status='pending' AND r.expires_at>NOW()) AS live_reservations FROM public.shard_registry s WHERE s.enabled=TRUE) load WHERE (max_accounts IS NULL OR account_count+live_reservations<max_accounts) AND (max_pending_reservations IS NULL OR live_reservations<max_pending_reservations) ORDER BY (account_count+live_reservations)::numeric/weight ASC,shard_id ASC LIMIT 1"
    );
    if (!candidate.rowCount) throw new Error("No account shard is currently enabled.");
    const shardId = candidate.rows[0].shard_id;
    const lockedShard = await client.query("SELECT shard_id FROM public.shard_registry WHERE shard_id=$1 AND enabled=TRUE FOR UPDATE", [shardId]);
    if (!lockedShard.rowCount) throw new Error("The selected account shard was disabled during allocation.");
    await client.query("UPDATE public.shard_reservations SET reservation_status='expired' WHERE shard_id=$1 AND reservation_status='pending' AND expires_at<=NOW()", [shardId]);
    let reservation;
    if (row) {
      reservation = await client.query(
        "UPDATE public.shard_reservations SET shard_id=$2,reservation_status='pending',created_at=NOW(),expires_at=NOW()+INTERVAL '30 minutes',committed_user_id=NULL,committed_at=NULL WHERE reservation_id=$1 RETURNING reservation_id",
        [row.reservation_id, shardId]
      );
    } else {
      reservation = await client.query(
        "INSERT INTO public.shard_reservations(username_normalized,shard_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 minutes') RETURNING reservation_id",
        [normalized, shardId]
      );
    }
    await client.query(
      "UPDATE public.shard_registry SET reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1",
      [shardId]
    );
    if (row && row.shard_id !== shardId) {
      await client.query(
        "UPDATE public.shard_registry SET reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1",
        [row.shard_id]
      );
    }
    await client.query("COMMIT");
    return { shardId, reservationId: reservation.rows[0].reservation_id };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    client.release();
  }
}
var directorySessionCache = /* @__PURE__ */ new Map();
var DIRECTORY_SESSION_CACHE_TTL_MS = 1e4;
var DIRECTORY_SESSION_CACHE_MAX = 5e3;
function rememberDirectorySession(token, userId, shardId, expiresAt) {
  const absoluteExpiry = new Date(expiresAt).getTime();
  if (!Number.isFinite(absoluteExpiry) || absoluteExpiry <= Date.now()) return;
  const key = digest(token);
  if (directorySessionCache.size >= DIRECTORY_SESSION_CACHE_MAX && !directorySessionCache.has(key)) {
    const oldest = directorySessionCache.keys().next().value;
    if (oldest) directorySessionCache.delete(oldest);
  }
  directorySessionCache.set(key, { userId, shardId, expiresAt: absoluteExpiry, cacheExpiresAt: Math.min(absoluteExpiry, Date.now() + DIRECTORY_SESSION_CACHE_TTL_MS) });
}
function forgetDirectorySession(token) {
  if (token) directorySessionCache.delete(digest(token));
}
async function resolveRequestShard(req, path) {
  if (path === "/commercial/write-conflict" && req.method === "POST") {
    const payload = await req.clone().json().catch(() => ({}));
    const userId = typeof payload.userId === "string" ? payload.userId : "";
    if (/^[0-9a-f-]{36}$/i.test(userId)) {
      const mapped = await directoryPool.query("SELECT shard_id FROM public.account_directory WHERE user_id=$1 AND account_status='active' LIMIT 1", [userId]);
      return { shardId: mapped.rows[0]?.shard_id || "A", reservationId: null };
    }
    return { shardId: "A", reservationId: null };
  }
  if (path === "/health" || path === "/plans") return { shardId: "A", reservationId: null };
  if (path === "/finance/token/verify") {
    const token2 = bearer(req);
    if (!token2) return { shardId: "A", reservationId: null };
    const result = await directoryPool.query(
      "SELECT shard_id FROM public.finance_token_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
      [digest(token2)]
    );
    return { shardId: result.rows[0]?.shard_id || "A", reservationId: null };
  }
  if (path === "/webhooks/stripe" && req.method === "POST") {
    const event = await req.clone().json().catch(() => ({}));
    const orderReference = typeof event?.data?.object?.client_reference_id === "string" ? event.data.object.client_reference_id : "";
    if (orderReference) {
      const result = await directoryPool.query(
        "SELECT shard_id FROM public.payment_directory WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1",
        [orderReference]
      );
      if (result.rowCount) return { shardId: result.rows[0].shard_id, reservationId: null };
      const chargeResult = await directoryPool.query("SELECT shard_id FROM public.account_charge_directory WHERE provider='stripe' AND provider_order_id=$1 LIMIT 1", [orderReference]);
      if (chargeResult.rowCount) return { shardId: chargeResult.rows[0].shard_id, reservationId: null };
    }
    return { shardId: "A", reservationId: null };
  }
  if ((path === "/auth/login" || path === "/auth/recovery/reset") && req.method === "POST") {
    const body = await req.clone().json().catch(() => ({}));
    const normalized = usernameOf(body.username).toLowerCase();
    const result = await directoryPool.query("SELECT shard_id FROM public.account_directory WHERE username_normalized=$1 AND account_status<>'deleted' LIMIT 1", [normalized]);
    return { shardId: result.rows[0]?.shard_id || "A", reservationId: null };
  }
  if (path === "/checkout/create" && req.method === "POST") {
    const body = await req.clone().json().catch(() => ({}));
    const reservation = await reserveRegistrationShard(usernameOf(body.username));
    return reservation;
  }
  if (path === "/account/invitations/verify" && req.method === "GET" || path === "/account/invitations/register" && req.method === "POST") {
    let code = "";
    if (req.method === "GET") code = new URL(req.url).searchParams.get("code") || "";
    else {
      const body = await req.clone().json().catch(() => ({}));
      code = typeof body.code === "string" ? body.code : "";
    }
    if (code) {
      const result = await directoryPool.query(
        "SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL LIMIT 1",
        [digest(code)]
      );
      if (result.rowCount) return { shardId: result.rows[0].shard_id, reservationId: null };
    }
    return { shardId: "A", reservationId: null };
  }
  const token = sessionToken(req);
  if (token) {
    const tokenHash = digest(token);
    const cached = directorySessionCache.get(tokenHash);
    if (cached && cached.cacheExpiresAt > Date.now() && cached.expiresAt > Date.now()) {
      return { shardId: cached.shardId, userId: cached.userId, reservationId: null };
    }
    if (cached) directorySessionCache.delete(tokenHash);
    const result = await directoryPool.query(
      "SELECT sd.user_id,sd.shard_id,sd.expires_at FROM public.session_directory sd JOIN public.account_directory ad ON ad.user_id=sd.user_id AND ad.account_status='active' WHERE sd.token_hash=$1 AND sd.revoked_at IS NULL AND sd.expires_at>NOW() LIMIT 1",
      [tokenHash]
    );
    if (result.rowCount) {
      rememberDirectorySession(token, result.rows[0].user_id, result.rows[0].shard_id, result.rows[0].expires_at);
      return { shardId: result.rows[0].shard_id, userId: result.rows[0].user_id, reservationId: null };
    }
    const legacy = await accountPools.A.query(
      "SELECT user_id,expires_at FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
      [digest(token)]
    );
    if (legacy.rowCount) {
      const legacyAccount = await ensureAccountDirectoryMapping(legacy.rows[0].user_id, "A");
      if (legacyAccount.accountStatus !== "active") return { shardId: "A", reservationId: null };
      await directoryPool.query(
        "INSERT INTO public.session_directory(token_hash,user_id,shard_id,expires_at) VALUES($1,$2,'A',$3) ON CONFLICT(token_hash) DO NOTHING",
        [digest(token), legacy.rows[0].user_id, legacy.rows[0].expires_at]
      );
      rememberDirectorySession(token, legacy.rows[0].user_id, "A", legacy.rows[0].expires_at);
      return { shardId: "A", userId: legacy.rows[0].user_id, reservationId: null };
    }
  }
  return { shardId: "A", reservationId: null };
}
async function mapDirectorySession(token, userId, expiresAt, sessionId, allowPending = false) {
  const shardId = currentShardId();
  const mapping = await ensureAccountDirectoryMapping(userId, shardId);
  if (mapping.accountStatus !== "active" && !(allowPending && mapping.accountStatus === "pending")) {
    throw new Error("This account is not active in the central DIRECTORY. Sign-in was stopped safely.");
  }
  await directoryPool.query(
    "INSERT INTO public.session_directory(token_hash,user_id,shard_id,expires_at,session_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT(token_hash) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,expires_at=EXCLUDED.expires_at,session_id=EXCLUDED.session_id,revoked_at=NULL",
    [digest(token), userId, shardId, expiresAt, sessionId]
  );
  rememberDirectorySession(token, userId, shardId, expiresAt);
}
async function commitDirectoryRegistration(userId, username, payment, accountStatus = "pending") {
  const shardId = currentShardId();
  const normalized = String(username || "").trim().toLowerCase();
  const client = await directoryPool.connect();
  try {
    await client.query("BEGIN");
    const insertedMapping = await client.query(
      "INSERT INTO public.account_directory(user_id,username_normalized,shard_id,account_status) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO NOTHING RETURNING user_id",
      [userId, normalized, shardId, accountStatus]
    );
    if (insertedMapping.rowCount) {
      await client.query("UPDATE public.shard_registry SET account_count=account_count+1,updated_at=NOW() WHERE shard_id=$1", [shardId]);
    } else {
      await client.query("UPDATE public.account_directory SET username_normalized=$2,shard_id=$3,account_status=$4,updated_at=NOW() WHERE user_id=$1", [userId, normalized, shardId, accountStatus]);
    }
    const contextReservation = accountContext.getStore()?.reservationId;
    if (contextReservation) {
      await client.query("UPDATE public.shard_reservations SET reservation_status='committed',committed_user_id=$2,committed_at=NOW() WHERE reservation_id=$1", [contextReservation, userId]);
    } else {
      await client.query("UPDATE public.shard_reservations SET reservation_status='committed',committed_user_id=$2,committed_at=NOW() WHERE username_normalized=$1 AND reservation_status='pending'", [normalized, userId]);
    }
    await client.query("UPDATE public.shard_registry SET reserved_count=(SELECT count(*) FROM public.shard_reservations r WHERE r.shard_id=$1 AND r.reservation_status='pending' AND r.expires_at>NOW()),updated_at=NOW() WHERE shard_id=$1", [shardId]);
    if (payment?.subscription_id) {
      await client.query(
        "INSERT INTO public.subscription_directory(subscription_id,user_id,shard_id) VALUES($1,$2,$3) ON CONFLICT(subscription_id) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id",
        [payment.subscription_id, userId, shardId]
      );
    }
    if (payment?.provider_order_id && payment?.id) {
      await client.query(
        "INSERT INTO public.payment_directory(provider,provider_order_id,payment_id,subscription_id,user_id,shard_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(provider,provider_order_id) DO UPDATE SET payment_id=EXCLUDED.payment_id,subscription_id=EXCLUDED.subscription_id,user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,updated_at=NOW()",
        [payment.provider || "stripe", payment.provider_order_id, payment.id, payment.subscription_id, userId, shardId]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    client.release();
  }
}
async function commitDirectoryPayment(userId, payment) {
  if (!payment?.id || !payment?.subscription_id || !payment?.provider_order_id) return;
  const shardId = currentShardId();
  await directoryPool.query(
    "INSERT INTO public.payment_directory(provider,provider_order_id,payment_id,subscription_id,user_id,shard_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(provider,provider_order_id) DO UPDATE SET payment_id=EXCLUDED.payment_id,subscription_id=EXCLUDED.subscription_id,user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id,updated_at=NOW()",
    [payment.provider || "stripe", payment.provider_order_id, payment.id, payment.subscription_id, userId, shardId]
  );
  await directoryPool.query(
    "INSERT INTO public.subscription_directory(subscription_id,user_id,shard_id) VALUES($1,$2,$3) ON CONFLICT(subscription_id) DO UPDATE SET user_id=EXCLUDED.user_id,shard_id=EXCLUDED.shard_id",
    [payment.subscription_id, userId, shardId]
  );
}
async function markDirectoryAccountActive(userId) {
  await directoryPool.query("UPDATE public.account_directory SET account_status='active',updated_at=NOW() WHERE user_id=$1", [userId]);
}
async function commitDirectoryInvitation(tokenHash, ownerUserId, expiresAt) {
  await directoryPool.query(
    "INSERT INTO public.invitation_directory(token_hash,owner_user_id,shard_id,expires_at) VALUES($1,$2,$3,$4) ON CONFLICT(token_hash) DO UPDATE SET owner_user_id=EXCLUDED.owner_user_id,shard_id=EXCLUDED.shard_id,expires_at=EXCLUDED.expires_at,revoked_at=NULL",
    [tokenHash, ownerUserId, currentShardId(), expiresAt]
  );
}
async function revokeDirectoryInvitation(tokenHash) {
  if (tokenHash) await directoryPool.query("UPDATE public.invitation_directory SET revoked_at=NOW() WHERE token_hash=$1", [tokenHash]);
}
async function identity(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const tokenHash = digest(token);
  const context = accountContext.getStore();
  let userId = context?.userId || null;
  if (!userId) {
    const directory = await directoryPool.query(
      "SELECT sd.user_id,sd.shard_id,sd.expires_at FROM public.session_directory sd JOIN public.account_directory ad ON ad.user_id=sd.user_id AND ad.account_status='active' WHERE sd.token_hash=$1 AND sd.revoked_at IS NULL AND sd.expires_at>NOW() LIMIT 1",
      [tokenHash]
    );
    if (!directory.rowCount || directory.rows[0].shard_id !== currentShardId()) return null;
    userId = directory.rows[0].user_id;
    rememberDirectorySession(token, userId, directory.rows[0].shard_id, directory.rows[0].expires_at);
  }
  const result = await pool.query(
    "SELECT u.id,u.username,u.role,u.account_type,u.last_login_at,s.id AS session_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.user_id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND s.created_at>NOW()-($3::int*INTERVAL '1 day') AND u.status='active' LIMIT 1",
    [tokenHash, userId, SESSION_ABSOLUTE_DAYS]
  );
  const authenticatedUser = result.rows[0] || null;
  if (authenticatedUser?.role === "admin") return null;
  return authenticatedUser;
}
async function createPersistentSession(userId, req) {
  const token = randomBytes2(32).toString("base64url");
  const device = sessionDeviceContext(req);
  const saved = await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at,device_key_hash,user_agent_hash,client_ip_hash,last_seen_at) VALUES($1,$2,NOW()+($3::int*INTERVAL '1 day'),$4,$5,$6,NOW()) RETURNING id,expires_at",
    [userId, digest(token), SESSION_DAYS, device.deviceKeyHash, device.userAgentHash, device.clientIpHash]
  );
  try {
    await mapDirectorySession(token, userId, saved.rows[0].expires_at, saved.rows[0].id);
  } catch (error) {
    await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1", [saved.rows[0].id]).catch(() => {
    });
    throw error;
  }
  return token;
}
async function createPendingRegistrationSession(userId, req) {
  const token = randomBytes2(32).toString("base64url");
  const device = sessionDeviceContext(req);
  await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL", [userId]);
  await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL", [userId]);
  const saved = await pool.query(
    "INSERT INTO public.sessions(user_id,token_hash,expires_at,device_key_hash,user_agent_hash,client_ip_hash,last_seen_at) VALUES($1,$2,NOW()+INTERVAL '48 hours',$3,$4,$5,NOW()) RETURNING id,expires_at",
    [userId, digest(token), device.deviceKeyHash, device.userAgentHash, device.clientIpHash]
  );
  try {
    await mapDirectorySession(token, userId, saved.rows[0].expires_at, saved.rows[0].id, true);
  } catch (error) {
    await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1", [saved.rows[0].id]).catch(() => {
    });
    throw error;
  }
  return token;
}
async function getSessionForRequest(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const result = await pool.query(
    "SELECT s.id,s.user_id FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND s.created_at>NOW()-($2::int*INTERVAL '1 day') AND u.status='active' AND u.role<>'admin' LIMIT 1",
    [digest(token), SESSION_ABSOLUTE_DAYS]
  );
  return result.rows[0] ? { ...result.rows[0], token } : null;
}
async function extendSession(sessionId) {
  const saved = await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day') WHERE id=$1 AND revoked_at IS NULL AND created_at>NOW()-($3::int*INTERVAL '1 day') RETURNING expires_at,token_hash",
    [sessionId, SESSION_DAYS, SESSION_ABSOLUTE_DAYS]
  );
  if (saved.rowCount) await directoryPool.query("UPDATE public.session_directory SET expires_at=$2 WHERE session_id=$1", [sessionId, saved.rows[0].expires_at]);
}
function clientAddress(req) {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  return (req.headers.get("cf-connecting-ip") || forwarded.split(",")[0] || "unknown").trim().slice(0, 100) || "unknown";
}
async function loginRateLimitState(key) {
  const result = await pool.query(
    "INSERT INTO public.auth_login_attempts(attempt_key,failures,window_started_at,updated_at) VALUES($1,0,NOW(),NOW()) ON CONFLICT(attempt_key) DO UPDATE SET failures=CASE WHEN public.auth_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 0 ELSE public.auth_login_attempts.failures END,window_started_at=CASE WHEN public.auth_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NOW() ELSE public.auth_login_attempts.window_started_at END,blocked_until=CASE WHEN public.auth_login_attempts.blocked_until<=NOW() THEN NULL ELSE public.auth_login_attempts.blocked_until END,updated_at=NOW() RETURNING failures,blocked_until",
    [key]
  );
  return result.rows[0] || { failures: 0, blocked_until: null };
}
async function recordLoginFailure(key) {
  await pool.query(
    "UPDATE public.auth_login_attempts SET failures=failures+1,blocked_until=CASE WHEN failures+1>=8 THEN NOW()+INTERVAL '15 minutes' ELSE blocked_until END,updated_at=NOW() WHERE attempt_key=$1",
    [key]
  );
  await pool.query("DELETE FROM public.auth_login_attempts WHERE updated_at<NOW()-INTERVAL '2 days'");
}
async function clearLoginFailures(key) {
  await pool.query("DELETE FROM public.auth_login_attempts WHERE attempt_key=$1", [key]);
}
function familyInvitationAttemptKey(req) {
  return loginAttemptKey("family-invitation", clientAddress(req));
}
async function familyInvitationRateLimit(req) {
  const key = familyInvitationAttemptKey(req);
  const state = await loginRateLimitState(key);
  const blockedUntil = state.blocked_until ? new Date(state.blocked_until).getTime() : 0;
  return { key, blockedUntil: Number.isFinite(blockedUntil) ? blockedUntil : 0 };
}
var CORE_LOGIN_URL = "https://southstabr.github.io/account/";
async function refreshUserSession(req, user) {
  await pool.query("UPDATE public.sessions SET last_seen_at=NOW() WHERE id=$1 AND revoked_at IS NULL AND last_seen_at<NOW()-INTERVAL '5 minutes'", [user.session_id]);
  const saved = await pool.query(
    "UPDATE public.sessions SET expires_at=NOW()+($2::int*INTERVAL '1 day'),last_seen_at=NOW() WHERE id=$1 AND revoked_at IS NULL AND created_at>NOW()-($3::int*INTERVAL '1 day') AND expires_at<NOW()+INTERVAL '7 days' RETURNING expires_at",
    [user.session_id, SESSION_DAYS, SESSION_ABSOLUTE_DAYS]
  );
  if (saved.rowCount) {
    await directoryPool.query("UPDATE public.session_directory SET expires_at=$2 WHERE session_id=$1", [user.session_id, saved.rows[0].expires_at]);
    const token2 = sessionToken(req);
    if (token2) rememberDirectorySession(token2, user.id, currentShardId(), saved.rows[0].expires_at);
  }
  const token = sessionToken(req);
  return token ? { "Set-Cookie": buildSessionCookie(token, SESSION_MAX_AGE) } : {};
}
async function effectiveEntitlementUserId(userId) {
  const result = await pool.query(
    `SELECT COALESCE((SELECT m.owner_user_id FROM public.account_memberships m WHERE m.member_user_id=$1 AND m.status='active' AND m.permissions @> '["product_access"]'::jsonb AND EXISTS(SELECT 1 FROM public.subscriptions family_sub JOIN public.plans family_plan ON family_plan.id=family_sub.plan_id WHERE family_sub.user_id=m.owner_user_id AND family_sub.status='active' AND family_sub.current_period_end>NOW() AND family_plan.family_seats>0 AND public.subscription_has_valid_entitlement(family_sub.id)) LIMIT 1),$1::uuid) AS entitlement_user_id`,
    [userId]
  );
  return result.rows[0]?.entitlement_user_id || userId;
}
async function getAreaAccessDecision(userId, areaIdentifier) {
  const identifier = String(areaIdentifier || "").trim();
  const canonical = identifier.toUpperCase() === "MONETA" ? "FINANCE" : identifier.toUpperCase();
  const system = await pool.query(
    "SELECT code,name,access_key,is_active,entitlement_template FROM public.systems WHERE (code=$1 OR access_key=$2) LIMIT 1",
    [canonical, identifier]
  );
  const area = system.rows[0];
  if (!area || area.is_active !== true) return { allowed: false, reason: "area_not_registered" };
  const [operation, membership] = await Promise.all([
    directoryPool.query(
      "SELECT access_key,operational_state,status_message,reason_code,retry_after,access_policy,metadata FROM public.area_access_registry WHERE access_key=$1 LIMIT 1",
      [area.access_key]
    ),
    pool.query(
      "SELECT m.id,m.status,m.permissions,COALESCE(p.decision,'inherit') AS area_decision,p.settings AS area_settings FROM public.account_memberships m LEFT JOIN public.account_membership_area_permissions p ON p.membership_id=m.id AND p.access_key=$2 WHERE m.member_user_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT 1",
      [userId, area.access_key]
    )
  ]);
  const registry = operation.rows[0];
  if (!registry) return { allowed: false, reason: "area_registry_unavailable", accessKey: area.access_key, system: area };
  const policy = registry.access_policy && typeof registry.access_policy === "object" ? registry.access_policy : {};
  if (!["available", "degraded"].includes(registry.operational_state) || policy.allow_new_sessions !== true || policy.allow_reads !== true || policy.allow_writes !== true) {
    return { allowed: false, reason: "area_temporarily_unavailable", accessKey: area.access_key, system: area, operations: registry };
  }
  const family = membership.rows[0] || null;
  if (family && (family.status !== "active" || !Array.isArray(family.permissions) || !family.permissions.includes("product_access") || family.area_decision === "deny")) {
    return { allowed: false, reason: family.area_decision === "deny" ? "family_area_disabled" : "family_product_access_disabled", accessKey: area.access_key, system: area, operations: registry };
  }
  const entitlementUserId = await effectiveEntitlementUserId(userId);
  const entitlement = await pool.query(
    "SELECT s.code,s.name,s.access_key,sub.current_period_end,pae.entitlements,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=sub.plan_id AND f.product_code IN ('CORE','HUB')),'{}'::jsonb) AS features FROM public.systems s JOIN public.plan_area_entitlements pae ON pae.system_id=s.id AND pae.access_key=s.access_key AND pae.enabled=TRUE JOIN public.subscriptions sub ON sub.plan_id=pae.plan_id WHERE s.access_key=$1 AND s.is_active=TRUE AND sub.user_id=$2 AND sub.status='active' AND sub.current_period_end IS NOT NULL AND sub.current_period_end>NOW() AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [area.access_key, entitlementUserId]
  );
  if (!entitlement.rowCount) return { allowed: false, reason: "payment_required", accessKey: area.access_key, system: area, operations: registry };
  let grants = entitlement.rows[0].entitlements || {};
  if (family?.area_decision === "custom" && family.area_settings && typeof family.area_settings === "object") {
    const custom = family.area_settings;
    const grantedCapabilities = Array.isArray(grants.capabilities) ? grants.capabilities : [];
    if (Array.isArray(custom.capabilities)) grants = { ...grants, capabilities: grantedCapabilities.filter((item) => custom.capabilities.includes(item)) };
    if (custom.limits && typeof custom.limits === "object" && grants.limits && typeof grants.limits === "object") {
      const limits = { ...grants.limits };
      for (const [key, value] of Object.entries(custom.limits)) {
        if (Number.isFinite(Number(value)) && Number.isFinite(Number(limits[key]))) limits[key] = Math.min(Number(value), Number(limits[key]));
      }
      grants = { ...grants, limits };
    }
    if (custom.features && typeof custom.features === "object" && !Array.isArray(custom.features) && grants.features && typeof grants.features === "object" && !Array.isArray(grants.features)) {
      const features = { ...grants.features };
      for (const [key, value] of Object.entries(custom.features)) {
        if (typeof features[key] === "boolean" && typeof value === "boolean") features[key] = features[key] && value;
        else if (Number.isFinite(Number(features[key])) && Number.isFinite(Number(value))) features[key] = Math.min(Number(features[key]), Number(value));
      }
      grants = { ...grants, features };
    }
  }
  return {
    allowed: true,
    accessKey: area.access_key,
    system: { code: entitlement.rows[0].code, name: entitlement.rows[0].name },
    validUntil: entitlement.rows[0].current_period_end,
    entitlements: grants,
    features: entitlement.rows[0].features || {},
    operations: {
      state: registry.operational_state,
      message: registry.status_message,
      reasonCode: registry.reason_code,
      retryAfter: registry.retry_after,
      policy
    }
  };
}
async function checkSystemAccess(req, origin) {
  const body = await bodyOf(req);
  const requestedKey = typeof body.accessKey === "string" ? body.accessKey.trim() : "";
  const requestedCode = typeof body.systemCode === "string" ? body.systemCode.trim().toUpperCase() : "";
  const identifier = requestedKey || requestedCode;
  if (!identifier || !requestedKey && !/^[A-Z0-9_-]{2,30}$/.test(requestedCode) || requestedKey && !/^southstabr\.area\.[a-z0-9_]+\.access$/.test(requestedKey)) {
    return json({ authorized: false, reason: "invalid_system", message: "The requested Southstabr area key is invalid." }, 400, origin);
  }
  const user = await identity(req);
  if (!user) return json({ authorized: false, reason: "login_required", redirectUrl: CORE_LOGIN_URL, message: "Sign in to Southstabr Core to continue." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const restriction = await getActiveAccountRestriction(user.id);
  if (restriction) return json({ authorized: false, reason: "account_restricted", restriction, dashboardAvailable: true, message: "Your dashboard remains available while contracted modules are restricted." }, 423, origin, sessionHeaders);
  const decision = await getAreaAccessDecision(user.id, identifier);
  if (!decision.allowed) {
    if (decision.reason === "area_temporarily_unavailable" || decision.reason === "area_registry_unavailable") {
      return json({
        authorized: false,
        reason: decision.reason,
        accessKey: decision.accessKey || requestedKey,
        area: decision.system || null,
        operations: decision.operations ? {
          state: decision.operations.operational_state,
          message: decision.operations.status_message,
          reasonCode: decision.operations.reason_code,
          retryAfter: decision.operations.retry_after
        } : null,
        message: decision.operations?.status_message || "This area is temporarily unavailable while Southstabr protects service capacity."
      }, 503, origin, sessionHeaders);
    }
    const reason = decision.reason === "family_area_disabled" ? "family_area_disabled" : decision.reason === "family_product_access_disabled" ? "family_product_access_disabled" : decision.reason === "area_not_registered" ? "area_not_registered" : "payment_required";
    return json({ authorized: false, reason, accessKey: decision.accessKey || requestedKey, message: reason === "family_area_disabled" ? "The Family owner has disabled this area for your account." : reason === "payment_required" ? "Your current membership does not include this area." : "This area is not enabled for this account." }, 403, origin, sessionHeaders);
  }
  return json({
    authorized: true,
    reason: "membership_active",
    accessKey: decision.accessKey,
    system: decision.system,
    validUntil: decision.validUntil,
    entitlements: decision.entitlements,
    features: decision.features,
    operations: decision.operations
  }, 200, origin, sessionHeaders);
}
function encodeJwtPart(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
async function createFinanceToken(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Sign in to Southstabr Core before opening Finance." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const requestedKey = typeof body.accessKey === "string" ? body.accessKey.trim() : "southstabr.area.finance.access";
  if (requestedKey !== "southstabr.area.finance.access")
    return json({ error: "invalid_area_key", reason: "area_not_registered", message: "The Finance token endpoint only issues access for the canonical Finance area key." }, 400, origin, sessionHeaders);
  const restriction = await getActiveAccountRestriction(user.id);
  if (restriction) return json({ error: "account_restricted", restriction, dashboardAvailable: true }, 423, origin, sessionHeaders);
  const financeDecision = await getAreaAccessDecision(user.id, requestedKey);
  if (!financeDecision.allowed) {
    const unavailable = financeDecision.reason === "area_temporarily_unavailable" || financeDecision.reason === "area_registry_unavailable";
    const familyDisabled = financeDecision.reason === "family_area_disabled" || financeDecision.reason === "family_product_access_disabled";
    return json({
      error: unavailable ? "area_temporarily_unavailable" : familyDisabled ? financeDecision.reason : "product_access_required",
      reason: financeDecision.reason,
      message: financeDecision.operations?.status_message || "Your account does not currently have operational Finance access.",
      accessKey: financeDecision.accessKey || requestedKey,
      operations: financeDecision.operations ? { state: financeDecision.operations.operational_state, retryAfter: financeDecision.operations.retry_after } : null
    }, unavailable ? 503 : 403, origin, sessionHeaders);
  }
  if (financeDecision.operations?.policy?.allow_reads !== true || financeDecision.operations?.policy?.allow_writes !== true)
    return json({ error: "finance_read_write_restricted", reason: "area_temporarily_unavailable", message: "Finance is temporarily running with restricted capabilities. New read-write sessions are paused.", accessKey: requestedKey }, 503, origin, sessionHeaders);
  if (!user.session_id || AUTH_TOKEN_SECRET.length < 32) return json({ error: "finance_auth_unavailable" }, 503, origin, sessionHeaders);
  const issuedAt = Math.floor(Date.now() / 1e3);
  const expiresAt = new Date((issuedAt + FINANCE_TOKEN_LIFETIME_SECONDS) * 1e3);
  const header = encodeJwtPart({ alg: "HS256", typ: "JWT" });
  const payload = encodeJwtPart({
    iss: "southstabr-hub",
    aud: "southstabr-finance",
    sub: user.id,
    sid: user.session_id,
    scope: "finance:readwrite",
    area_access_key: requestedKey,
    iat: issuedAt,
    exp: issuedAt + FINANCE_TOKEN_LIFETIME_SECONDS,
    jti: randomUUID()
  });
  const signingInput = header + "." + payload;
  const signature = createHmac3("sha256", AUTH_TOKEN_SECRET).update(signingInput).digest("base64url");
  const token = signingInput + "." + signature;
  return json({ token, tokenType: "Bearer", expiresAt: expiresAt.toISOString(), userId: user.id, scope: "finance:readwrite", accessKey: requestedKey }, 200, origin, sessionHeaders);
}
async function getActiveAccountRestriction(userId) {
  const result = await pool.query(
    "SELECT id,restriction_type,source_occurrence_id,applied_at,expires_at FROM public.account_access_restrictions WHERE owner_user_id=COALESCE((SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1),$1) AND state='active' AND applied_at<=NOW() AND (expires_at IS NULL OR expires_at>NOW()) ORDER BY CASE restriction_type WHEN 'penalty_pending' THEN 0 ELSE 1 END,applied_at DESC LIMIT 1",
    [userId]
  );
  const row = result.rows[0];
  return row ? { id: row.id, type: row.restriction_type, sourceOccurrenceId: row.source_occurrence_id, appliedAt: row.applied_at, expiresAt: row.expires_at, dashboardAvailable: true, modulesRestricted: true } : null;
}
async function recordFinanceWriteConflict(req, origin) {
  const timestamp = req.headers.get("x-southstabr-timestamp") || "";
  const signature = req.headers.get("x-southstabr-signature") || "";
  if (!/^\d{13}$/.test(timestamp) || !/^[a-f0-9]{64}$/i.test(signature) || Math.abs(Date.now() - Number(timestamp)) > 5 * 60 * 1e3)
    return json({ error: "invalid_service_signature" }, 401, origin);
  const raw = await req.text();
  const expected = createHmac3("sha256", AUTH_TOKEN_SECRET).update(timestamp + "." + raw).digest();
  const supplied = Buffer.from(signature, "hex");
  if (expected.length !== supplied.length || !timingSafeEqual3(expected, supplied))
    return json({ error: "invalid_service_signature" }, 401, origin);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_service_payload" }, 400, origin);
  }
  const uuid = (value) => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  const operationId = (value) => typeof value === "string" && value.length >= 16 && value.length <= 160 && !/[\u0000-\u001f]/.test(value);
  if (!uuid(body.userId) || !uuid(body.activeSessionId) || !uuid(body.requestingSessionId) || body.activeSessionId === body.requestingSessionId || !operationId(body.activeOperationId) || !operationId(body.operationId) || body.activeOperationId === body.operationId || !["profile_save", "manual_backup", "import"].includes(body.operationType) || !["BRL", "CAD", "USD"].includes(body.currency))
    return json({ error: "invalid_service_payload" }, 400, origin);
  const sessions = await pool.query(
    "SELECT id FROM public.sessions WHERE user_id=$1 AND id=ANY($2::uuid[]) AND revoked_at IS NULL AND expires_at>NOW() AND created_at>NOW()-INTERVAL '90 days'",
    [body.userId, [body.activeSessionId, body.requestingSessionId]]
  );
  if (sessions.rowCount !== 2) return json({ error: "sessions_not_active_or_not_same_account" }, 409, origin);
  const membership = await pool.query(
    "SELECT owner_user_id FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",
    [body.userId]
  );
  if (membership.rowCount) return json({ ok: true, recorded: false, reason: "family_guest_identity_independent" }, 202, origin);
  const accountOwnerId = body.userId;
  const fingerprint = digest([body.userId, ...[body.activeSessionId, body.requestingSessionId].sort(), ...[body.activeOperationId, body.operationId].sort()].join("|"));
  const context = {
    confidence: "confirmed_write_lock_conflict",
    operationType: body.operationType,
    currency: body.currency,
    activeSessionId: body.activeSessionId,
    requestingSessionId: body.requestingSessionId,
    activeOperationId: body.activeOperationId,
    operationId: body.operationId,
    detectedAt: new Date(Number(timestamp)).toISOString(),
    explanation: "Two distinct active sessions attempted overlapping server-side database writes. Device count, open tabs and read-only requests were not used as evidence."
  };
  const saved = await pool.query(
    "INSERT INTO public.account_session_events(owner_user_id,user_id,session_id,event_type,context,signal_fingerprint,last_seen_at,signal_count,review_status) VALUES($1,$2,$3,'concurrent_write_detected',$4::jsonb,$5,NOW(),1,'pending') ON CONFLICT(owner_user_id,signal_fingerprint) WHERE event_type='concurrent_write_detected' AND signal_fingerprint IS NOT NULL DO UPDATE SET last_seen_at=NOW(),signal_count=public.account_session_events.signal_count+1,context=EXCLUDED.context RETURNING id,review_status,signal_count",
    [accountOwnerId, body.userId, body.requestingSessionId, JSON.stringify(context), fingerprint]
  );
  return json({ ok: true, recorded: true, event: saved.rows[0] }, 202, origin);
}
async function verifyFinanceToken(req, origin) {
  const token = bearer(req);
  if (!token) return json({ authenticated: false, error: "unauthorized" }, 401, origin);
  if (token.includes(".")) {
    const parts = token.split(".");
    if (parts.length !== 3 || AUTH_TOKEN_SECRET.length < 32) return json({ authenticated: false, error: "unauthorized" }, 401, origin);
    let header, claims;
    try {
      header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
      return json({ authenticated: false, error: "unauthorized" }, 401, origin);
    }
    const expected = createHmac3("sha256", AUTH_TOKEN_SECRET).update(parts[0] + "." + parts[1]).digest();
    let supplied;
    try {
      supplied = Buffer.from(parts[2], "base64url");
    } catch {
      return json({ authenticated: false, error: "unauthorized" }, 401, origin);
    }
    const now = Math.floor(Date.now() / 1e3);
    const tokenAreaKey = claims.area_access_key || "southstabr.area.finance.access";
    if (header.alg !== "HS256" || header.typ !== "JWT" || expected.length !== supplied.length || !timingSafeEqual3(expected, supplied) || claims.iss !== "southstabr-hub" || claims.aud !== "southstabr-finance" || claims.scope !== "finance:readwrite" || tokenAreaKey !== "southstabr.area.finance.access" || !/^[0-9a-f-]{36}$/i.test(claims.sub || "") || !/^[0-9a-f-]{36}$/i.test(claims.sid || "") || !Number.isInteger(claims.exp) || claims.exp <= now || claims.exp - now > 120)
      return json({ authenticated: false, error: "unauthorized" }, 401, origin);
    const session = await pool.query("SELECT u.id AS user_id,s.id AS session_id,s.expires_at FROM public.sessions s JOIN public.users u ON u.id=s.user_id WHERE s.id=$1 AND s.user_id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW() AND s.created_at>NOW()-($3::int*INTERVAL '1 day') AND u.status='active' LIMIT 1", [claims.sid, claims.sub, SESSION_ABSOLUTE_DAYS]);
    if (!session.rowCount) return json({ authenticated: false, error: "unauthorized" }, 401, origin);
    const restriction2 = await getActiveAccountRestriction(session.rows[0].user_id);
    if (restriction2) return json({ authenticated: false, error: "account_restricted", restriction: restriction2 }, 403, origin);
    const financeDecision2 = await getAreaAccessDecision(session.rows[0].user_id, tokenAreaKey);
    if (!financeDecision2.allowed) {
      const unavailable = financeDecision2.reason === "area_temporarily_unavailable" || financeDecision2.reason === "area_registry_unavailable";
      const familyDisabled = financeDecision2.reason === "family_area_disabled" || financeDecision2.reason === "family_product_access_disabled";
      return json({
        authenticated: false,
        error: unavailable ? "area_temporarily_unavailable" : familyDisabled ? financeDecision2.reason : "product_access_required",
        reason: financeDecision2.reason,
        accessKey: financeDecision2.accessKey || tokenAreaKey,
        message: financeDecision2.operations?.status_message || null,
        operations: financeDecision2.operations ? { state: financeDecision2.operations.operational_state, retryAfter: financeDecision2.operations.retry_after } : null
      }, unavailable ? 503 : 403, origin);
    }
    if (financeDecision2.operations?.policy?.allow_reads !== true || financeDecision2.operations?.policy?.allow_writes !== true)
      return json({ authenticated: false, error: "finance_read_write_restricted", reason: "area_temporarily_unavailable", accessKey: financeDecision2.accessKey }, 503, origin);
    return json({ authenticated: true, userId: session.rows[0].user_id, sessionId: session.rows[0].session_id, scope: "finance:readwrite", accessKey: financeDecision2.accessKey, expiresAt: new Date(claims.exp * 1e3).toISOString() }, 200, origin);
  }
  const result = await pool.query("SELECT u.id AS user_id,f.id AS token_id,s.id AS session_id,f.expires_at FROM public.finance_access_tokens f JOIN public.sessions s ON s.id=f.session_id AND s.user_id=f.user_id JOIN public.users u ON u.id=f.user_id WHERE f.token_hash=$1 AND f.scope='finance:readwrite' AND f.expires_at>NOW() AND s.revoked_at IS NULL AND s.expires_at>NOW() AND s.created_at>NOW()-($2::int*INTERVAL '1 day') AND u.status='active' LIMIT 1", [digest(token), SESSION_ABSOLUTE_DAYS]);
  const row = result.rows[0];
  if (!row) return json({ authenticated: false, error: "unauthorized" }, 401, origin);
  const restriction = await getActiveAccountRestriction(row.user_id);
  if (restriction) return json({ authenticated: false, error: "account_restricted", restriction }, 403, origin);
  const financeDecision = await getAreaAccessDecision(row.user_id, "southstabr.area.finance.access");
  if (!financeDecision.allowed) {
    const unavailable = financeDecision.reason === "area_temporarily_unavailable" || financeDecision.reason === "area_registry_unavailable";
    const familyDisabled = financeDecision.reason === "family_area_disabled" || financeDecision.reason === "family_product_access_disabled";
    if (!unavailable) {
      await pool.query("DELETE FROM public.finance_access_tokens WHERE id=$1", [row.token_id]);
      await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1", [digest(token)]);
    }
    return json({
      authenticated: false,
      error: unavailable ? "area_temporarily_unavailable" : familyDisabled ? financeDecision.reason : "product_access_required",
      reason: financeDecision.reason,
      accessKey: financeDecision.accessKey || "southstabr.area.finance.access",
      message: financeDecision.operations?.status_message || null
    }, unavailable ? 503 : 403, origin);
  }
  if (financeDecision.operations?.policy?.allow_reads !== true || financeDecision.operations?.policy?.allow_writes !== true)
    return json({ authenticated: false, error: "finance_read_write_restricted", reason: "area_temporarily_unavailable", accessKey: financeDecision.accessKey }, 503, origin);
  await pool.query("UPDATE public.finance_access_tokens SET last_used_at=NOW() WHERE id=$1", [row.token_id]);
  return json({ authenticated: true, userId: row.user_id, sessionId: row.session_id, scope: "finance:readwrite", expiresAt: row.expires_at }, 200, origin);
}
async function activeFamilyPlan(db, ownerUserId) {
  const result = await db.query(
    "SELECT sub.id,sub.current_period_end,p.name AS plan_name,p.family_seats FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [ownerUserId]
  );
  return result.rows[0] || null;
}
var familyManagement = createFamilyManagementHandlers({ pool, directoryPool, identity, refreshUserSession, bodyOf, json });
var friendManagement = createFriendManagementHandlers({ directoryPool, accountPools, identity, refreshUserSession, effectiveEntitlementUserId, bodyOf, json });
async function getFamilyOverview(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const headers = await refreshUserSession(req, user);
  const member = await pool.query("SELECT m.id AS membership_id,m.family_id,m.owner_user_id,m.joined_at,m.status,m.permissions,owner.username AS owner_username FROM public.account_memberships m JOIN public.users owner ON owner.id=m.owner_user_id WHERE m.member_user_id=$1 AND m.status IN ('active','suspended') ORDER BY m.joined_at DESC NULLS LAST,m.id DESC LIMIT 1", [user.id]);
  if (member.rowCount) {
    const row = member.rows[0], plan2 = await activeFamilyPlan(pool, row.owner_user_id);
    const [history2, areaRows] = await Promise.all([
      pool.query("SELECT action,details,created_at FROM public.account_relationship_history WHERE family_id=$1 AND member_user_id=$2 ORDER BY created_at DESC LIMIT 20", [row.family_id, user.id]),
      plan2 ? pool.query(
        "SELECT s.code,s.name,s.access_key,pae.entitlements,COALESCE(mape.decision,'inherit') AS decision,mape.settings FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key LEFT JOIN public.account_membership_area_permissions mape ON mape.membership_id=$2 AND mape.access_key=pae.access_key WHERE pae.plan_id=(SELECT plan_id FROM public.subscriptions WHERE id=$1) AND pae.enabled=TRUE AND s.is_active=TRUE ORDER BY s.name",
        [plan2.id, row.membership_id]
      ) : Promise.resolve({ rows: [] })
    ]);
    const permissions = Array.isArray(row.permissions) ? row.permissions : [];
    const areas = areaRows.rows.map((area) => ({ ...area, enabled: area.decision !== "deny" && row.status === "active" && permissions.includes("product_access") }));
    return json({
      role: "guest",
      accountType: user.account_type,
      familyId: row.family_id,
      membershipId: row.membership_id,
      relationshipStatus: row.status,
      joinedAt: row.joined_at,
      permissions,
      areaPermissions: areas,
      owner: { username: row.owner_username },
      plan: plan2 ? { name: plan2.plan_name, guestSeats: Number(plan2.family_seats), validUntil: plan2.current_period_end } : null,
      access: plan2 && row.status === "active" && permissions.includes("product_access") ? "active" : "suspended",
      history: history2.rows
    }, 200, origin, headers);
  }
  const plan = await activeFamilyPlan(pool, user.id);
  const family = await pool.query("SELECT id,status,created_at FROM public.account_families WHERE owner_user_id=$1 LIMIT 1", [user.id]);
  const [guests, invitations, history, availableAreas] = await Promise.all([
    pool.query(
      "SELECT m.id,m.status,m.joined_at,m.permissions,u.username,COALESCE(profile.display_name,u.username) AS display_name,COALESCE((SELECT jsonb_object_agg(map.access_key,jsonb_build_object('decision',map.decision,'settings',map.settings)) FROM public.account_membership_area_permissions map WHERE map.membership_id=m.id),'{}'::jsonb) AS area_permissions FROM public.account_memberships m JOIN public.users u ON u.id=m.member_user_id LEFT JOIN public.account_profiles profile ON profile.user_id=u.id WHERE m.owner_user_id=$1 AND m.status='active' ORDER BY m.joined_at DESC NULLS LAST,m.id",
      [user.id]
    ),
    pool.query("SELECT id,status,created_at,expires_at FROM public.account_invitations WHERE owner_user_id=$1 AND status='pending' AND expires_at>NOW() ORDER BY created_at DESC", [user.id]),
    pool.query("SELECT action,details,created_at,member_user_id FROM public.account_relationship_history WHERE owner_user_id=$1 ORDER BY created_at DESC LIMIT 30", [user.id]),
    plan ? pool.query(
      "SELECT s.code,s.name,s.access_key,pae.entitlements FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=(SELECT plan_id FROM public.subscriptions WHERE id=$1) AND pae.enabled=TRUE AND s.is_active=TRUE ORDER BY s.name",
      [plan.id]
    ) : Promise.resolve({ rows: [] })
  ]);
  if (plan) await pool.query("UPDATE public.users SET account_type='family_owner',updated_at=NOW() WHERE id=$1 AND account_type='individual'", [user.id]);
  const seats = plan ? Number(plan.family_seats) : 0;
  return json({
    role: "owner",
    accountType: plan ? "family_owner" : user.account_type,
    enabled: Boolean(plan),
    family: family.rows[0] ? { id: family.rows[0].id, status: family.rows[0].status, createdAt: family.rows[0].created_at } : null,
    plan: plan ? { name: plan.plan_name, guestSeats: seats, validUntil: plan.current_period_end } : null,
    guestSeats: seats,
    guestCount: guests.rowCount,
    pendingInvitationCount: invitations.rowCount,
    availableSeats: Math.max(0, seats - guests.rowCount - invitations.rowCount),
    availableAreas: availableAreas.rows,
    guests: guests.rows.map((row) => ({ ...row, permissions: Array.isArray(row.permissions) ? row.permissions : [], areaPermissions: row.area_permissions || {} })),
    invitations: invitations.rows,
    history: history.rows
  }, 200, origin, headers);
}
async function createFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const existingMembership = await pool.query(
    "SELECT 1 FROM public.account_memberships WHERE member_user_id=$1 AND status='active' LIMIT 1",
    [user.id]
  );
  if (existingMembership.rowCount) {
    return json({ error: "family_guest_cannot_invite", message: "A guest account cannot create invitations for another Family membership." }, 403, origin, sessionHeaders);
  }
  const client = await pool.connect();
  const token = randomBytes2(32).toString("base64url");
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('family-seats'))", [user.id]);
    const familyResult = await client.query("INSERT INTO public.account_families(owner_user_id) VALUES($1) ON CONFLICT(owner_user_id) DO UPDATE SET updated_at=NOW() RETURNING id", [user.id]);
    await client.query("UPDATE public.users SET account_type='family_owner',updated_at=NOW() WHERE id=$1", [user.id]);
    const plan = await activeFamilyPlan(client, user.id);
    if (!plan) {
      await client.query("ROLLBACK");
      return json({ error: "family_plan_required", message: "An active Family membership is required to invite guests." }, 403, origin, sessionHeaders);
    }
    const counts = await client.query(
      "SELECT (SELECT count(*) FROM public.account_memberships WHERE owner_user_id=$1 AND status='active')::int AS active_guests,(SELECT count(*) FROM public.account_invitations WHERE owner_user_id=$1 AND status='pending' AND expires_at>NOW())::int AS pending_invitations",
      [user.id]
    );
    const occupied = Number(counts.rows[0].active_guests) + Number(counts.rows[0].pending_invitations);
    if (occupied >= Number(plan.family_seats)) {
      await client.query("ROLLBACK");
      return json({ error: "family_seats_full", message: "All guest places included in this membership are already in use." }, 409, origin, sessionHeaders);
    }
    const inserted = await client.query(
      "INSERT INTO public.account_invitations(owner_user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '7 days') RETURNING id,expires_at",
      [user.id, digest(token)]
    );
    await client.query("INSERT INTO public.account_relationship_history(family_id,owner_user_id,actor_user_id,action,details) VALUES($1,$2,$2,'guest_invited',jsonb_build_object('invitationId',$3::text))", [familyResult.rows[0].id, user.id, inserted.rows[0].id]);
    await client.query("COMMIT");
    try {
      await commitDirectoryInvitation(digest(token), user.id, inserted.rows[0].expires_at);
    } catch (directoryError) {
      await pool.query("UPDATE public.account_invitations SET status='revoked',revoked_at=NOW() WHERE id=$1 AND status='pending'", [inserted.rows[0].id]).catch(() => {
      });
      console.error("[southstabr-core-api] family invitation routing failed", directoryError.message);
      return json({ error: "invitation_routing_unavailable", message: "The invitation could not be routed safely. No usable invitation was created; try again." }, 503, origin, sessionHeaders);
    }
    return json({ ok: true, invitation: { id: inserted.rows[0].id, expiresAt: inserted.rows[0].expires_at, uses: 1 }, invitationUrl: "https://southstabr.github.io/account/?mode=guest&code=" + encodeURIComponent(token) }, 201, origin, sessionHeaders);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    client.release();
  }
}
async function revokeFamilyGuest(req, origin) {
  return familyManagement.removeGuest(req, origin);
}
async function revokeFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const invitationId = typeof body.invitationId === "string" ? body.invitationId.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(invitationId)) return json({ error: "invalid_invitation" }, 400, origin, sessionHeaders);
  const client = await pool.connect();
  let invitation;
  try {
    await client.query("BEGIN");
    const selected = await client.query(
      "SELECT id,owner_user_id,token_hash FROM public.account_invitations WHERE id=$1 AND owner_user_id=$2 AND status='pending' FOR UPDATE",
      [invitationId, user.id]
    );
    if (!selected.rowCount) {
      await client.query("ROLLBACK");
      return json({ error: "invitation_not_found", message: "This invitation is no longer available." }, 404, origin, sessionHeaders);
    }
    invitation = selected.rows[0];
    await client.query(
      "UPDATE public.account_invitations SET status='revoked',revoked_at=NOW() WHERE id=$1 AND owner_user_id=$2 AND status='pending'",
      [invitation.id, user.id]
    );
    const history = await client.query(
      "INSERT INTO public.account_relationship_history(family_id,owner_user_id,actor_user_id,action,details) SELECT id,owner_user_id,owner_user_id,'invitation_revoked',jsonb_build_object('invitationId',$2::text) FROM public.account_families WHERE owner_user_id=$1 RETURNING id",
      [user.id, invitation.id]
    );
    if (!history.rowCount) throw Object.assign(new Error("The Family record required for the invitation audit was not found."), { status: 409 });
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    client.release();
  }
  let directoryCleanupPending = false;
  try {
    await revokeDirectoryInvitation(invitation.token_hash);
  } catch (error) {
    directoryCleanupPending = true;
    console.error("[southstabr-core-api] invitation directory cleanup pending", error.message);
  }
  return json({ ok: true, directoryCleanupPending }, 200, origin, sessionHeaders);
}
async function verifyFamilyInvitation(req, origin) {
  const attempt = await familyInvitationRateLimit(req);
  if (attempt.blockedUntil > Date.now()) return json({ valid: false, error: "invitation_rate_limited", message: "Too many invitation attempts. Try again later." }, 429, origin, { "Retry-After": String(Math.ceil((attempt.blockedUntil - Date.now()) / 1e3)) });
  const code = new URL(req.url).searchParams.get("code") || "";
  if (code.length < 32 || code.length > 128) {
    await recordLoginFailure(attempt.key);
    return json({ valid: false, message: "This invitation link is invalid or incomplete." }, 400, origin);
  }
  const result = await pool.query(
    "SELECT i.id,i.expires_at,u.username AS owner_username,p.name AS plan_name,p.family_seats,(SELECT count(*)::int FROM public.account_memberships m WHERE m.owner_user_id=i.owner_user_id AND m.status='active') AS active_guests FROM public.account_invitations i JOIN public.users u ON u.id=i.owner_user_id JOIN public.subscriptions sub ON sub.user_id=i.owner_user_id JOIN public.plans p ON p.id=sub.plan_id WHERE i.token_hash=$1 AND i.status='pending' AND i.expires_at>NOW() AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 AND public.subscription_has_valid_entitlement(sub.id) ORDER BY sub.current_period_end DESC LIMIT 1",
    [digest(code)]
  );
  if (!result.rowCount) {
    await recordLoginFailure(attempt.key);
    return json({ valid: false, message: "This invitation has expired, been revoked or is no longer eligible." }, 404, origin);
  }
  await clearLoginFailures(attempt.key);
  if (Number(result.rows[0].active_guests) >= Number(result.rows[0].family_seats)) {
    return json({ valid: false, message: "This Family membership has no free guest places." }, 409, origin);
  }
  return json({
    valid: true,
    ownerUsername: result.rows[0].owner_username,
    planName: result.rows[0].plan_name,
    expiresAt: result.rows[0].expires_at,
    guestSeats: Number(result.rows[0].family_seats),
    availableSeats: Number(result.rows[0].family_seats) - Number(result.rows[0].active_guests)
  }, 200, origin);
}
async function acceptFamilyInvitationForUser(client, userId, code) {
  const invitation = await client.query(
    "SELECT id,owner_user_id,expires_at,status FROM public.account_invitations WHERE token_hash=$1 FOR UPDATE",
    [digest(code)]
  );
  const invite = invitation.rows[0];
  if (!invite || invite.status !== "pending" || new Date(invite.expires_at) <= /* @__PURE__ */ new Date()) {
    throw Object.assign(new Error("This invitation has expired or is no longer available."), { status: 410 });
  }
  if (invite.owner_user_id === userId) {
    throw Object.assign(new Error("You cannot accept your own invitation."), { status: 409 });
  }
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('family-seats'))", [invite.owner_user_id]);
  const familyResult = await client.query(
    "INSERT INTO public.account_families(owner_user_id) VALUES($1) ON CONFLICT(owner_user_id) DO UPDATE SET updated_at=NOW() RETURNING id",
    [invite.owner_user_id]
  );
  const familyId = familyResult.rows[0].id;
  await client.query("UPDATE public.users SET account_type='family_owner',updated_at=NOW() WHERE id=$1", [invite.owner_user_id]);
  const plan = await activeFamilyPlan(client, invite.owner_user_id);
  if (!plan) throw Object.assign(new Error("The owner's Family membership is no longer active."), { status: 409 });
  const count = await client.query(
    "SELECT count(*)::int AS active_guests FROM public.account_memberships WHERE owner_user_id=$1 AND status='active'",
    [invite.owner_user_id]
  );
  if (Number(count.rows[0].active_guests) >= Number(plan.family_seats)) {
    throw Object.assign(new Error("This Family membership has no free guest places."), { status: 409 });
  }
  const existing = await client.query(
    "SELECT id,status FROM public.account_memberships WHERE member_user_id=$1 LIMIT 1",
    [userId]
  );
  if (existing.rows[0]?.status === "active") {
    throw Object.assign(new Error("This account is already linked to a Family membership."), { status: 409 });
  }
  const owned = await client.query(
    "SELECT 1 FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=$1 AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 LIMIT 1",
    [userId]
  );
  if (owned.rowCount) {
    throw Object.assign(new Error("An account that owns an active Family membership cannot join another Family membership as a guest."), { status: 409 });
  }
  if (existing.rowCount) {
    await client.query(
      `UPDATE public.account_memberships SET owner_user_id=$1,family_id=$2,role='guest',permissions='["product_access"]'::jsonb,status='active',invited_at=NOW(),joined_at=NOW(),removed_at=NULL WHERE id=$3`,
      [invite.owner_user_id, familyId, existing.rows[0].id]
    );
  } else {
    await client.query(
      `INSERT INTO public.account_memberships(owner_user_id,member_user_id,family_id,role,permissions,status,joined_at) VALUES($1,$2,$3,'guest','["product_access"]'::jsonb,'active',NOW())`,
      [invite.owner_user_id, userId, familyId]
    );
  }
  await client.query("UPDATE public.users SET account_type='family_guest',updated_at=NOW() WHERE id=$1", [userId]);
  await client.query(
    "INSERT INTO public.account_relationship_history(family_id,owner_user_id,member_user_id,actor_user_id,action,details) VALUES($1,$2,$3,$2,'guest_joined','{}'::jsonb)",
    [familyId, invite.owner_user_id, userId]
  );
  await client.query(
    "UPDATE public.account_invitations SET status='accepted',accepted_by_user_id=$2,accepted_at=NOW() WHERE id=$1",
    [invite.id, userId]
  );
}
async function acceptFamilyInvitation(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Sign in before accepting a Family invitation." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const body = await bodyOf(req);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const invitationAttempt = await familyInvitationRateLimit(req);
  if (invitationAttempt.blockedUntil > Date.now()) return json({ error: "invitation_rate_limited", message: "Too many invitation attempts. Try again later." }, 429, origin, sessionHeaders);
  if (code.length < 32 || code.length > 128) {
    await recordLoginFailure(invitationAttempt.key);
    return json({ error: "invalid_invitation_code", message: "The invitation code is invalid." }, 400, origin, sessionHeaders);
  }
  if (body.termsAccepted !== true || body.privacyAccepted !== true) {
    return json({ error: "legal_acceptance_required", message: "Accept the current Terms of Service and Privacy Notice before joining a Family account." }, 400, origin, sessionHeaders);
  }
  const invitationRoute = await directoryPool.query(
    "SELECT shard_id FROM public.invitation_directory WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1",
    [digest(code)]
  );
  if (!invitationRoute.rowCount) {
    await recordLoginFailure(invitationAttempt.key);
    return json({ error: "invitation_not_found", message: "This invitation is not registered in the central account directory." }, 404, origin, sessionHeaders);
  }
  if (invitationRoute.rows[0].shard_id !== currentShardId())
    return json({ error: "family_shard_mismatch", message: "This account and the Family owner are stored in different account shards. The invitation cannot be linked without a safe account migration." }, 409, origin, sessionHeaders);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await acceptFamilyInvitationForUser(client, user.id, code);
    await client.query("INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,acceptance_source) VALUES($1,'legal-20261230-r5','legal-20261230-r5','family_invitation_acceptance') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING", [user.id]);
    await client.query("COMMIT");
    await clearLoginFailures(invitationAttempt.key);
    return json({ ok: true, message: "Your account has joined the Family membership." }, 200, origin, sessionHeaders);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    return json({ error: "invitation_not_accepted", message: error.message || "The invitation could not be accepted." }, error.status || 500, origin, sessionHeaders);
  } finally {
    client.release();
  }
}
async function registerFamilyInvitation(req, origin) {
  const body = await bodyOf(req);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const username = usernameOf(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const confirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
  const invitationAttempt = await familyInvitationRateLimit(req);
  if (invitationAttempt.blockedUntil > Date.now()) return json({ error: "invitation_rate_limited", message: "Too many invitation attempts. Try again later." }, 429, origin, { "Retry-After": String(Math.ceil((invitationAttempt.blockedUntil - Date.now()) / 1e3)) });
  if (code.length < 32 || code.length > 128) {
    await recordLoginFailure(invitationAttempt.key);
    return json({ error: "invalid_invitation_code" }, 400, origin);
  }
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username)) return json({ error: "invalid_username" }, 400, origin);
  if (password.length < 10 || password.length > 128) return json({ error: "invalid_password" }, 400, origin);
  if (password !== confirmation) return json({ error: "password_confirmation_mismatch" }, 400, origin);
  if (body.termsAccepted !== true || body.privacyAccepted !== true) return json({ error: "terms_acceptance_required", message: "Accept the current Terms of Service and Privacy Notice before creating a guest account." }, 400, origin);
  const client = await pool.connect();
  let createdUser;
  let alreadyAccepted = false;
  try {
    await client.query("BEGIN");
    const invitationResult = await client.query(
      "SELECT id,owner_user_id,expires_at,status,accepted_by_user_id FROM public.account_invitations WHERE token_hash=$1 FOR UPDATE",
      [digest(code)]
    );
    const invite = invitationResult.rows[0];
    if (!invite || invite.status === "revoked" || invite.status !== "pending" && invite.status !== "accepted" || invite.status === "pending" && new Date(invite.expires_at) <= /* @__PURE__ */ new Date()) {
      await client.query("ROLLBACK");
      await recordLoginFailure(invitationAttempt.key);
      return json({ error: "invitation_unavailable", message: "This Family invitation is invalid, expired or no longer available." }, 410, origin);
    }
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [username.toLowerCase()]);
    const existing = await client.query(
      "SELECT id,username,password_hash,status,account_type,role FROM public.users WHERE LOWER(username)=LOWER($1) FOR UPDATE",
      [username]
    );
    if (existing.rowCount) {
      const row = existing.rows[0];
      if (invite.status !== "accepted" || invite.accepted_by_user_id !== row.id || row.status !== "active" || row.account_type !== "family_guest") {
        await client.query("ROLLBACK");
        return json({ error: "username_unavailable", message: "That username is already registered. Sign in to the existing account, then reopen the invitation." }, 409, origin);
      }
      const acceptedMembership = await client.query(
        "SELECT id FROM public.account_memberships WHERE owner_user_id=$1 AND member_user_id=$2 AND role='guest' AND status='active' LIMIT 1",
        [invite.owner_user_id, row.id]
      );
      if (!acceptedMembership.rowCount) {
        await client.query("ROLLBACK");
        return json({ error: "invitation_account_mismatch", message: "This account is not an active guest under the Family invitation." }, 409, origin);
      }
      const passwordValid = await passwordMatches(password, row.password_hash);
      if (!passwordValid) {
        await client.query("ROLLBACK");
        return json({ error: "invalid_credentials", message: "The username or password could not be verified for this completed Family registration." }, 401, origin);
      }
      createdUser = { id: row.id, username: row.username, role: row.role };
      alreadyAccepted = true;
      await client.query("ROLLBACK");
    } else {
      if (invite.status !== "pending") {
        await client.query("ROLLBACK");
        return json({ error: "invitation_already_used", message: "This invitation has already been accepted by another account." }, 409, origin);
      }
      const passwordHashValue = await passwordHash(password);
      const created = await client.query(
        "INSERT INTO public.users(username,username_normalized,password_hash,status,account_type) VALUES($1,$2,$3,'active','family_guest') RETURNING id,username,role",
        [username, username.toLowerCase(), passwordHashValue]
      );
      createdUser = created.rows[0];
      await client.query(
        "INSERT INTO public.terms_acceptances(user_id,terms_version,privacy_version,acceptance_source) VALUES($1,'legal-20261230-r5','legal-20261230-r5','family_invitation') ON CONFLICT(user_id,terms_version,privacy_version) DO NOTHING",
        [createdUser.id]
      );
      await acceptFamilyInvitationForUser(client, createdUser.id, code);
      await client.query("COMMIT");
    }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    return json({ error: "invitation_registration_failed", message: error.message || "The invited account could not be created." }, error.status || 500, origin);
  } finally {
    client.release();
  }
  try {
    await commitDirectoryRegistration(createdUser.id, createdUser.username, null, "active");
  } catch (error) {
    console.error("[southstabr-core-api] Family invite account routing failed", error.message);
    return json({ error: "account_routing_unavailable", message: "The guest account is safely stored, but account routing could not be completed yet. Submit the same invitation, username and password again to resume the registration." }, 503, origin);
  }
  await clearLoginFailures(invitationAttempt.key);
  const token = await createPersistentSession(createdUser.id, req);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1", [createdUser.id]);
  return json({
    ok: true,
    user: { id: createdUser.id, username: createdUser.username },
    status: "active",
    resumed: alreadyAccepted
  }, alreadyAccepted ? 200 : 201, origin, { "Set-Cookie": buildSessionCookie(token, SESSION_MAX_AGE) });
}
var publicPlansCache = null;
var publicPlansCacheAt = 0;
var publicPlansPromise = null;
var PUBLIC_PLANS_CACHE_TTL_MS = 6e4;
async function plans(origin) {
  const now = Date.now();
  if (publicPlansCache && now - publicPlansCacheAt < PUBLIC_PLANS_CACHE_TTL_MS) {
    return json({ plans: publicPlansCache }, 200, origin);
  }
  if (!publicPlansPromise) {
    publicPlansPromise = pool.query(
      "SELECT p.id,p.code,p.tier_code,p.name,p.description,p.price_cents,p.currency,p.billing_interval,p.is_active,p.is_purchasable,p.family_seats,p.sort_order,ARRAY(SELECT s.code FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE AND s.is_active=TRUE ORDER BY s.code) AS system_codes,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'name',s.name,'access_key',pae.access_key,'entitlements',pae.entitlements) ORDER BY s.code) FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE AND s.is_active=TRUE),'[]'::jsonb) AS systems,COALESCE((SELECT jsonb_agg(jsonb_build_object('code',s.code,'accessKey',pae.access_key,'entitlements',pae.entitlements) ORDER BY s.code) FROM public.plan_area_entitlements pae JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key WHERE pae.plan_id=p.id AND pae.enabled=TRUE AND s.is_active=TRUE),'[]'::jsonb) AS area_entitlements,30 AS access_days,'one_time' AS payment_mode,COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value) FROM public.plan_feature_values f WHERE f.plan_id=p.id AND f.product_code IN ('CORE','HUB')),'{}'::jsonb) AS features FROM public.plans p WHERE p.is_active=TRUE ORDER BY p.sort_order,p.billing_interval"
    ).then((result) => result.rows);
  }
  try {
    const rows = await publicPlansPromise;
    publicPlansCache = rows;
    publicPlansCacheAt = Date.now();
    return json({ plans: rows }, 200, origin);
  } finally {
    publicPlansPromise = null;
  }
}
var createCheckout = createRegistrationHandler({
  pool,
  bodyOf,
  json,
  usernameOf,
  passwordHash,
  passwordMatches,
  randomUUID,
  STRIPE_PAYMENT_LINK,
  STRIPE_PAYMENT_LINK_ID,
  STRIPE_PAYMENT_LINKS,
  STRIPE_SECRET_KEY,
  AUDIT_SQL,
  createPendingRegistrationSession,
  buildSessionCookie,
  PENDING_SESSION_MAX_AGE,
  commitDirectoryRegistration
});
var createLegacyRenewalCheckout = createRenewalHandler({
  pool,
  bodyOf,
  json,
  identity,
  randomUUID,
  STRIPE_PAYMENT_LINK,
  STRIPE_PAYMENT_LINK_ID,
  STRIPE_PAYMENT_LINKS,
  AUDIT_SQL,
  commitDirectoryPayment
});
var adminControl = createAdminControlHandlers({
  directoryPool,
  accountPools,
  bodyOf,
  json,
  passwordMatches,
  AUTH_TOKEN_SECRET,
  clientAddress,
  stripeCheckoutAvailable: STRIPE_API_CONFIGURED
});
var commercialHandlers = createCommercialHandlers({
  pool,
  directoryPool,
  accountPools,
  identity,
  adminIdentity: adminControl.identity,
  bodyOf,
  json,
  randomUUID,
  currentShardId,
  STRIPE_SECRET_KEY,
  commitDirectoryPayment
});
var areaOperationsHandlers = createAreaOperationsHandlers({ directoryPool, accountPools, identity, adminIdentity: adminControl.identity, bodyOf, json });
var createRenewalCheckout = STRIPE_SECRET_KEY ? commercialHandlers.createPlanCheckout : createLegacyRenewalCheckout;
var { stripeWebhook } = createPaymentHandlers({
  pool,
  json,
  STRIPE_WEBHOOK_SECRET,
  STRIPE_PAYMENT_LINK,
  STRIPE_PAYMENT_LINK_ID,
  STRIPE_PAYMENT_LINKS,
  STRIPE_SECRET_KEY,
  AUDIT_SQL,
  onPaymentConfirmed: markDirectoryAccountActive,
  onChargeWebhook: commercialHandlers.handleChargeWebhook
});
var currentPayment = createPaymentStatusHandler({
  pool,
  getSessionForRequest,
  extendSession,
  buildSessionCookie,
  SESSION_MAX_AGE,
  json
});
async function login(req, origin) {
  const body = await bodyOf(req);
  const username = usernameOf(body.username);
  const password = typeof body.password === "string" ? body.password : "";
  const validInput = Boolean(username) && username.length <= 50 && password.length >= 1 && password.length <= 128;
  const attemptKey = loginAttemptKey(username, clientAddress(req));
  const limitState = await loginRateLimitState(attemptKey);
  if (limitState.blocked_until && new Date(limitState.blocked_until).getTime() > Date.now())
    return json({ error: "too_many_attempts", message: "Too many sign-in attempts. Please wait 15 minutes before trying again." }, 429, origin);
  if (!validInput) {
    await recordLoginFailure(attemptKey);
    return json({ error: "invalid_credentials", message: "Your username or password is incorrect." }, 401, origin);
  }
  const result = await pool.query(
    "SELECT id,username,password_hash,role,status,account_type FROM public.users WHERE LOWER(username)=LOWER($1) LIMIT 1",
    [username]
  );
  const user = result.rows[0];
  const passwordValid = await passwordMatches(password, user?.password_hash || DUMMY_PASSWORD_HASH);
  if (!user || !passwordValid || user.status !== "active") {
    await recordLoginFailure(attemptKey);
    return json({ error: "invalid_credentials", message: "Your username or password is incorrect." }, 401, origin);
  }
  if (user.role === "admin") {
    return json({ error: "owner_auth_required", message: "This identity can sign in only through the dedicated Southstabr Control authentication." }, 403, origin);
  }
  await clearLoginFailures(attemptKey);
  const token = await createPersistentSession(user.id, req);
  await pool.query("UPDATE public.users SET last_login_at=NOW(),updated_at=NOW() WHERE id=$1", [user.id]);
  let recoveryCode = null;
  const recoveryClient = await pool.connect();
  try {
    await recoveryClient.query("BEGIN");
    await recoveryClient.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext('account-recovery-code'))", [user.id]);
    const activeRecovery = await recoveryClient.query("SELECT id FROM public.account_recovery_codes WHERE user_id=$1 AND used_at IS NULL AND revoked_at IS NULL LIMIT 1", [user.id]);
    if (!activeRecovery.rowCount) {
      recoveryCode = randomBytes2(32).toString("base64url");
      await recoveryClient.query("INSERT INTO public.account_recovery_codes(user_id,code_hash) VALUES($1,$2)", [user.id, digest(recoveryCode)]);
      await recoveryClient.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'account_recovery_code_created','user',$1,'{}'::jsonb)", [user.id]);
    }
    await recoveryClient.query("COMMIT");
  } catch (error) {
    await recoveryClient.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    recoveryClient.release();
  }
  await pool.query(
    "INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id) VALUES($1,'user_signed_in','user',$1)",
    [user.id]
  );
  return json(
    { ok: true, user: { id: user.id, username: user.username, role: user.role, accountType: user.account_type }, expiresIn: SESSION_MAX_AGE, recoveryCode },
    200,
    origin,
    { "Set-Cookie": buildSessionCookie(token, SESSION_MAX_AGE) }
  );
}
async function createRecoveryCode(req, origin) {
  const user = await identity(req);
  if (!user || user.role === "admin") return json({ error: "unauthorized" }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const code = randomBytes2(32).toString("base64url");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE public.account_recovery_codes SET revoked_at=NOW() WHERE user_id=$1 AND used_at IS NULL AND revoked_at IS NULL", [user.id]);
    await client.query("INSERT INTO public.account_recovery_codes(user_id,code_hash) VALUES($1,$2)", [user.id, digest(code)]);
    await client.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'account_recovery_code_created','user',$1,'{}'::jsonb)", [user.id]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    client.release();
  }
  return json({ ok: true, recoveryCode: code, message: "Save this code somewhere private. It is shown only once and replaces any previous recovery code." }, 201, origin, sessionHeaders);
}
async function resetPasswordWithRecoveryCode(req, origin) {
  const body = await bodyOf(req);
  const username = usernameOf(body.username);
  const code = typeof body.recoveryCode === "string" ? body.recoveryCode.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const confirmation = typeof body.passwordConfirmation === "string" ? body.passwordConfirmation : "";
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username) || !/^[A-Za-z0-9_-]{40,100}$/.test(code) || password.length < 10 || password.length > 128 || password !== confirmation) {
    return json({ error: "recovery_invalid", message: "The recovery details are invalid or the code has already been used." }, 400, origin);
  }
  const attemptKey = loginAttemptKey(username, clientAddress(req));
  const limitState = await loginRateLimitState(attemptKey);
  if (limitState.blocked_until && new Date(limitState.blocked_until).getTime() > Date.now())
    return json({ error: "too_many_attempts", message: "Too many recovery attempts. Please wait 15 minutes before trying again." }, 429, origin);
  const userResult = await pool.query("SELECT id,username,role FROM public.users WHERE username_normalized=$1 LIMIT 1", [username.toLowerCase()]);
  const target = userResult.rows[0];
  if (!target || target.role === "admin") {
    await recordLoginFailure(attemptKey);
    return json({ error: "recovery_invalid", message: "The recovery details are invalid or the code has already been used." }, 400, origin);
  }
  const client = await pool.connect();
  let sessionIds = [];
  try {
    await client.query("BEGIN");
    const saved = await client.query("SELECT id FROM public.account_recovery_codes WHERE user_id=$1 AND code_hash=$2 AND used_at IS NULL AND revoked_at IS NULL FOR UPDATE", [target.id, digest(code)]);
    if (!saved.rowCount) {
      await client.query("ROLLBACK");
      await recordLoginFailure(attemptKey);
      return json({ error: "recovery_invalid", message: "The recovery details are invalid or the code has already been used." }, 400, origin);
    }
    const passwordDigest = await passwordHash(password);
    const sessions = await client.query("SELECT id FROM public.sessions WHERE user_id=$1 AND revoked_at IS NULL", [target.id]);
    sessionIds = sessions.rows.map((row) => row.id);
    await client.query("UPDATE public.sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL", [target.id]);
    await client.query("UPDATE public.users SET password_hash=$2,updated_at=NOW() WHERE id=$1", [target.id, passwordDigest]);
    await client.query("UPDATE public.account_recovery_codes SET used_at=NOW() WHERE id=$1", [saved.rows[0].id]);
    await client.query("INSERT INTO public.audit_log(actor_user_id,event_type,entity_type,entity_id,details) VALUES($1,'password_recovered','user',$1,'{}'::jsonb)", [target.id]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
    });
    throw error;
  } finally {
    client.release();
  }
  await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL", [target.id]);
  for (const sessionId of sessionIds) {
    const removed = await pool.query("DELETE FROM public.finance_access_tokens WHERE session_id=$1 RETURNING token_hash", [sessionId]);
    for (const item of removed.rows) await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1", [item.token_hash]);
  }
  await clearLoginFailures(attemptKey);
  return json({ ok: true, message: "Your password has been reset. Sign in again with your new password." }, 200, origin, { "Set-Cookie": clearSessionCookie() });
}
async function me(req, origin) {
  const token = sessionToken(req);
  const user = await identity(req);
  if (!user) return token ? json({ error: "session_expired", message: "Your session is invalid, revoked or has expired." }, 401, origin) : json({ error: "unauthorized", message: "Sign in to Southstabr Core to continue." }, 401, origin);
  const sessionHeaders = await refreshUserSession(req, user);
  const profile = await pool.query(
    `WITH owner AS (
       SELECT COALESCE((
         SELECT m.owner_user_id FROM public.account_memberships m
          WHERE m.member_user_id=$1 AND m.status='active'
            AND m.permissions @> '["product_access"]'::jsonb
            AND EXISTS(SELECT 1 FROM public.subscriptions family_sub JOIN public.plans family_plan ON family_plan.id=family_sub.plan_id WHERE family_sub.user_id=m.owner_user_id AND family_sub.status='active' AND family_sub.current_period_end>NOW() AND family_plan.family_seats>0 AND public.subscription_has_valid_entitlement(family_sub.id))
          LIMIT 1
       ),$1) AS user_id
     ),
     subscription_row AS (
       SELECT sub.id,sub.plan_id,sub.status,sub.price_cents,sub.currency,
         sub.current_period_start,sub.current_period_end,sub.cancel_at_period_end,
         p.code AS plan_code,p.tier_code,p.name AS plan_name,p.billing_interval,
         30 AS access_days,CASE WHEN sub.billing_mode='stripe_subscription' THEN 'automatic' ELSE 'one_time' END AS payment_mode,sub.billing_mode,p.family_seats,
         p.price_cents AS current_plan_price_cents,
         COALESCE((SELECT jsonb_object_agg(f.feature_code,f.feature_value)
           FROM public.plan_feature_values f
           WHERE f.plan_id=p.id AND f.product_code IN ('CORE','HUB')),'{}'::jsonb) AS features,
         grant_record.grant_type,grant_record.ends_at AS grant_ends_at
       FROM public.subscriptions sub
       JOIN public.plans p ON p.id=sub.plan_id
       LEFT JOIN LATERAL (
         SELECT grant_type,ends_at
         FROM public.subscription_grants
         WHERE subscription_id=sub.id AND revoked_at IS NULL
           AND starts_at<=NOW() AND ends_at>NOW()
         ORDER BY created_at DESC LIMIT 1
       ) grant_record ON TRUE
       WHERE sub.user_id=(SELECT user_id FROM owner)
         AND sub.status IN ('active','past_due','expired','canceled')
       ORDER BY sub.created_at DESC LIMIT 1
     ),
     active_access AS (
       SELECT EXISTS(
         SELECT 1 FROM public.subscriptions sub
         WHERE sub.user_id=(SELECT user_id FROM owner)
           AND sub.status='active' AND sub.current_period_end>NOW()
           AND public.subscription_has_valid_entitlement(sub.id)
       ) AS active
     ),
     systems AS (
       SELECT s.code,s.name,s.access_key,pae.entitlements,
         (membership.id IS NULL OR (membership.status='active' AND membership.permissions @> '["product_access"]'::jsonb AND COALESCE(area_permission.decision,'inherit')<>'deny')) AS family_allowed
       FROM public.subscriptions sub
       JOIN public.plan_area_entitlements pae ON pae.plan_id=sub.plan_id AND pae.enabled=TRUE
       JOIN public.systems s ON s.id=pae.system_id AND s.access_key=pae.access_key
       LEFT JOIN public.account_memberships membership ON membership.member_user_id=$1
       LEFT JOIN public.account_membership_area_permissions area_permission ON area_permission.membership_id=membership.id AND area_permission.access_key=s.access_key
       WHERE sub.user_id=(SELECT user_id FROM owner)
         AND sub.status='active'
         AND public.subscription_has_valid_entitlement(sub.id)
         AND sub.current_period_end>NOW() AND s.is_active=TRUE
       GROUP BY s.code,s.name,s.access_key,pae.entitlements,family_allowed
     ),
     pending_row AS (
       SELECT sub.id AS subscription_id,sub.plan_id,sub.price_cents,sub.currency,
         p.name AS plan_name,p.billing_interval,COALESCE(pay.checkout_url,pay.provider_receipt_url) AS checkout_url,pay.provider_invoice_id,pay.due_at,pay.created_at
       FROM public.payments pay
       JOIN public.subscriptions sub ON sub.id=pay.subscription_id
       JOIN public.plans p ON p.id=sub.plan_id
       WHERE pay.user_id=$1 AND pay.provider='stripe' AND pay.status='pending_review'
       ORDER BY pay.created_at DESC LIMIT 1
     ),
     activity_rows AS (
       SELECT event_type,entity_type,details,created_at
       FROM public.audit_log WHERE actor_user_id=$1
       ORDER BY created_at DESC LIMIT 8
     ),
     profile_row AS (
       SELECT public_profile_id,display_name FROM public.account_profiles WHERE user_id=$1
     ),
     account_row AS (
       SELECT u.account_type,
         COALESCE(m.family_id,f.id) AS family_id,
         COALESCE(m.owner_user_id,u.id) AS owner_user_id,
         family_owner.username AS owner_username,
         m.role AS membership_role,m.status AS membership_status,
         COALESCE(m.permissions,'[]'::jsonb) AS permissions,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE (SELECT count(*)::int FROM public.account_memberships gm WHERE gm.owner_user_id=u.id AND gm.status='active') END AS guest_count,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE COALESCE((SELECT p.family_seats FROM public.subscriptions sub JOIN public.plans p ON p.id=sub.plan_id WHERE sub.user_id=u.id AND sub.status='active' AND sub.current_period_end>NOW() AND p.family_seats>0 ORDER BY sub.current_period_end DESC LIMIT 1),0) END AS guest_limit,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE (SELECT count(*)::int FROM public.account_warnings w WHERE w.owner_user_id=u.id AND w.state='issued') END AS warnings_count,
         CASE WHEN u.account_type='family_guest' THEN 0 ELSE (SELECT count(*)::int FROM public.account_charges ch WHERE ch.owner_user_id=u.id AND ch.status IN ('awaiting_payment','overdue','manual_review')) END AS pending_charge_count
       FROM public.users u
       LEFT JOIN LATERAL (SELECT family_id,owner_user_id,role,status,permissions FROM public.account_memberships WHERE member_user_id=u.id ORDER BY created_at DESC LIMIT 1) m ON TRUE
       LEFT JOIN public.account_families f ON f.owner_user_id=u.id
       LEFT JOIN public.users family_owner ON family_owner.id=m.owner_user_id
       WHERE u.id=$1
     )
     SELECT
       (SELECT active FROM active_access) AS has_access,
       (SELECT current_period_end FROM subscription_row) AS valid_until,
       (SELECT to_jsonb(s) FROM subscription_row s) AS subscription,
       (SELECT to_jsonb(p) FROM pending_row p) AS pending_checkout,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('code',code,'name',name) ORDER BY name) FROM systems),'[]'::jsonb) AS systems,
       COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC) FROM activity_rows a),'[]'::jsonb) AS recent_activity,
       (SELECT to_jsonb(a) FROM account_row a) AS account,
       (SELECT to_jsonb(p) FROM profile_row p) AS profile`,
    [user.id]
  );
  const row = profile.rows[0] || {};
  const accountRow = row.account || {};
  const profileRow = row.profile || {};
  const hasAccess = row.has_access === true;
  const pendingCheckout = row.pending_checkout || null;
  const accessStatus = hasAccess ? "active" : pendingCheckout ? "payment_pending" : "renewal_due";
  let availableSystems = [];
  let areaStatuses = [];
  let areaAvailabilityVerified = false;
  const candidateSystems = hasAccess ? Array.isArray(row.systems) ? row.systems : [] : [];
  try {
    const keys = candidateSystems.map((item) => item.access_key).filter(Boolean);
    const operational = keys.length ? await directoryPool.query(
      "SELECT access_key,operational_state,status_message,reason_code,retry_after,access_policy FROM public.area_access_registry WHERE access_key=ANY($1::text[])",
      [keys]
    ) : { rows: [] };
    const statusByKey = new Map(operational.rows.map((item) => [item.access_key, item]));
    areaStatuses = candidateSystems.map((item) => {
      const state = statusByKey.get(item.access_key);
      const policy = state?.access_policy || {};
      const familyAllowed = item.family_allowed !== false;
      const available = Boolean(familyAllowed && state && ["available", "degraded"].includes(state.operational_state) && policy.allow_new_sessions === true && policy.allow_reads === true && policy.allow_writes === true);
      return { ...item, familyAllowed, available, operationalState: state?.operational_state || "unknown", statusMessage: state?.status_message || null, reasonCode: !familyAllowed ? "family_area_disabled" : state?.reason_code || "area_registry_unavailable", retryAfter: state?.retry_after || null };
    });
    availableSystems = areaStatuses.filter((item) => item.available);
    areaAvailabilityVerified = true;
  } catch (error) {
    areaStatuses = candidateSystems.map((item) => ({ ...item, available: false, operationalState: "unknown", reasonCode: "area_registry_unavailable", statusMessage: "Area availability could not be verified." }));
    console.error("[southstabr-core-api] area availability could not be loaded", error.message);
  }
  return json({
    user: { id: user.id, username: user.username, role: user.role, accountType: accountRow.account_type || user.account_type, lastLoginAt: user.last_login_at },
    profile: { publicId: profileRow.public_profile_id || null, displayName: profileRow.display_name || user.username },
    account: {
      type: accountRow.account_type || user.account_type || "individual",
      familyId: accountRow.family_id || null,
      relationshipStatus: accountRow.membership_status || null,
      role: accountRow.membership_role || (accountRow.account_type === "family_owner" ? "owner" : "individual"),
      owner: accountRow.owner_user_id ? { id: accountRow.owner_user_id, username: accountRow.owner_username || user.username } : null,
      permissions: Array.isArray(accountRow.permissions) ? accountRow.permissions : [],
      guestCount: Number(accountRow.guest_count || 0),
      guestLimit: accountRow.guest_limit === null || accountRow.guest_limit === void 0 ? 0 : Number(accountRow.guest_limit),
      warningsCount: Number(accountRow.warnings_count || 0),
      pendingChargeCount: Number(accountRow.pending_charge_count || 0)
    },
    access: { status: accessStatus, validUntil: hasAccess ? row.valid_until ?? null : null },
    subscription: row.subscription || null,
    pendingCheckout,
    systems: availableSystems,
    areaStatuses,
    areaAvailabilityVerified,
    recentActivity: row.recent_activity || []
  }, 200, origin, sessionHeaders);
}
async function trackAccess(req, origin) {
  const user = await identity(req);
  if (!user) return json({ error: "unauthorized", message: "Your session is invalid or has expired." }, 401, origin);
  const body = await bodyOf(req);
  const requested = typeof body.accessKey === "string" ? body.accessKey.trim() : typeof body.systemCode === "string" ? body.systemCode.trim().toUpperCase() : "";
  if (!requested) return json({ error: "invalid_system", message: "Choose an area access key." }, 400, origin);
  const decision = await getAreaAccessDecision(user.id, requested);
  if (!decision.allowed) return json({
    error: decision.reason || "access_not_included",
    message: decision.operations?.status_message || "This area is not available to this account.",
    accessKey: decision.accessKey || requested,
    operations: decision.operations ? { state: decision.operations.operational_state, retryAfter: decision.operations.retry_after } : null
  }, decision.reason === "area_temporarily_unavailable" || decision.reason === "area_registry_unavailable" ? 503 : 403, origin);
  const system = await pool.query("SELECT id,code,name FROM public.systems WHERE access_key=$1 AND is_active=TRUE LIMIT 1", [decision.accessKey]);
  if (!system.rowCount) return json({ error: "area_not_registered" }, 503, origin);
  await pool.query(AUDIT_SQL.systemOpened, [user.id, system.rows[0].id, system.rows[0].code]);
  return json({ ok: true, system: { code: system.rows[0].code, name: system.rows[0].name, accessKey: decision.accessKey } }, 201, origin);
}
async function logout(req, origin) {
  const token = sessionToken(req);
  if (token) {
    const tokenHash = digest(token);
    const session = await pool.query("SELECT id FROM public.sessions WHERE token_hash=$1 AND revoked_at IS NULL", [tokenHash]);
    if (session.rowCount) {
      const financeTokens = await pool.query("DELETE FROM public.finance_access_tokens WHERE session_id=$1 RETURNING token_hash", [session.rows[0].id]);
      for (const item of financeTokens.rows) await directoryPool.query("UPDATE public.finance_token_directory SET revoked_at=NOW() WHERE token_hash=$1", [item.token_hash]);
      await pool.query("UPDATE public.sessions SET revoked_at=NOW() WHERE id=$1 AND revoked_at IS NULL", [session.rows[0].id]);
    }
    await directoryPool.query("UPDATE public.session_directory SET revoked_at=NOW() WHERE token_hash=$1", [tokenHash]);
    forgetDirectorySession(token);
  }
  return json({ ok: true }, 200, origin, { "Set-Cookie": clearSessionCookie() });
}
var index_default = {
  async fetch(req) {
    const origin = originOf(req);
    if (req.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device-ID",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "600",
        "Vary": "Origin"
      } });
    }
    if (req.headers.has("origin") && !origin) return json({ error: "origin_not_allowed" }, 403);
    const path = new URL(req.url).pathname.replace(/\/+$/, "") || "/";
    const isAdminPath = path === "/admin" || path.startsWith("/admin/");
    if ((isAdminPath || OWNER_ONLY_COMMERCIAL_PATHS.has(path)) && origin !== ALLOWED_ORIGIN) {
      return json({ error: "admin_origin_forbidden", message: "Administrator endpoints are restricted to the Southstabr GitHub Pages origin and a verified owner session." }, 403, origin);
    }
    try {
      const requestContext = await resolveRequestShard(req, path);
      return await accountContext.run(requestContext, async () => {
        try {
          if (req.method === "GET" && path === "/health") {
            const [accountsA, accountsB, directory] = await Promise.all([
              accountPools.A.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists,to_regprocedure('public.subscription_has_valid_entitlement(uuid)') IS NOT NULL AS entitlement_function_exists,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_006_account_relationship_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_007_family_history_owner_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_008_family_guest_account_invariant')) AS account_integrity_migration,(SELECT is_nullable='NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='account_memberships' AND column_name='family_id') AS family_membership_required,EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_memberships_guest_permissions_check' AND convalidated) AS guest_permissions_constrained,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_009_account_profiles') AS profile_identity_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_003_two_area_plan_access') AS plan_area_access_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_004_social_friend_entitlement') AS social_entitlements_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_005_stripe_plan_catalogue') AS stripe_plan_catalogue_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_006_keyed_area_entitlements') AS keyed_area_entitlements_ready,to_regclass('public.plan_area_entitlements') IS NOT NULL AS plan_area_entitlements_table,to_regclass('public.account_membership_area_permissions') IS NOT NULL AS membership_area_permissions_table").then((result) => ({ state: "connected", database: result.rows[0].database_name, accountTableExists: result.rows[0].account_table_exists, plansTableExists: result.rows[0].plans_table_exists, entitlementFunctionExists: result.rows[0].entitlement_function_exists, accountIntegrityMigration: result.rows[0].account_integrity_migration, familyMembershipRequired: result.rows[0].family_membership_required, guestPermissionsConstrained: result.rows[0].guest_permissions_constrained, profileIdentityReady: result.rows[0].profile_identity_ready, planAreaAccessReady: result.rows[0].plan_area_access_ready, socialEntitlementsReady: result.rows[0].social_entitlements_ready, stripePlanCatalogueReady: result.rows[0].stripe_plan_catalogue_ready, keyedAreaEntitlementsReady: result.rows[0].keyed_area_entitlements_ready, planAreaEntitlementsTable: result.rows[0].plan_area_entitlements_table, membershipAreaPermissionsTable: result.rows[0].membership_area_permissions_table })).catch(() => ({ state: "unavailable" })),
              accountPools.B.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists,to_regprocedure('public.subscription_has_valid_entitlement(uuid)') IS NOT NULL AS entitlement_function_exists,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_006_account_relationship_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_007_family_history_owner_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_008_family_guest_account_invariant')) AS account_integrity_migration,(SELECT is_nullable='NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='account_memberships' AND column_name='family_id') AS family_membership_required,EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_memberships_guest_permissions_check' AND convalidated) AS guest_permissions_constrained,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_009_account_profiles') AS profile_identity_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_003_two_area_plan_access') AS plan_area_access_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_004_social_friend_entitlement') AS social_entitlements_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_005_stripe_plan_catalogue') AS stripe_plan_catalogue_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_006_keyed_area_entitlements') AS keyed_area_entitlements_ready,to_regclass('public.plan_area_entitlements') IS NOT NULL AS plan_area_entitlements_table,to_regclass('public.account_membership_area_permissions') IS NOT NULL AS membership_area_permissions_table").then((result) => ({ state: "connected", database: result.rows[0].database_name, accountTableExists: result.rows[0].account_table_exists, plansTableExists: result.rows[0].plans_table_exists, entitlementFunctionExists: result.rows[0].entitlement_function_exists, accountIntegrityMigration: result.rows[0].account_integrity_migration, familyMembershipRequired: result.rows[0].family_membership_required, guestPermissionsConstrained: result.rows[0].guest_permissions_constrained, profileIdentityReady: result.rows[0].profile_identity_ready, planAreaAccessReady: result.rows[0].plan_area_access_ready, socialEntitlementsReady: result.rows[0].social_entitlements_ready, stripePlanCatalogueReady: result.rows[0].stripe_plan_catalogue_ready, keyedAreaEntitlementsReady: result.rows[0].keyed_area_entitlements_ready, planAreaEntitlementsTable: result.rows[0].plan_area_entitlements_table, membershipAreaPermissionsTable: result.rows[0].membership_area_permissions_table })).catch(() => ({ state: "unavailable" })),
              directoryPool.query("SELECT current_database() AS database_name,(SELECT count(*)::int FROM public.shard_registry WHERE enabled) AS active_shards,(SELECT count(*)::int FROM public.account_directory) AS mapped_accounts,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_002_friend_relationships') AS friend_relationships_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_007_global_area_operations') AS area_operations_ready,to_regclass('public.area_access_registry') IS NOT NULL AS area_registry_table,to_regclass('public.area_access_audit') IS NOT NULL AS area_access_audit_table,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_008_area_capacity_policies') AS area_capacity_policies_ready,to_regclass('public.area_capacity_policies') IS NOT NULL AS area_capacity_policies_table").then((result) => ({ state: "connected", database: result.rows[0].database_name, activeShards: result.rows[0].active_shards, mappedAccounts: result.rows[0].mapped_accounts, friendRelationshipsReady: result.rows[0].friend_relationships_ready, areaOperationsReady: result.rows[0].area_operations_ready, areaRegistryTable: result.rows[0].area_registry_table, areaAccessAuditTable: result.rows[0].area_access_audit_table, areaCapacityPoliciesReady: result.rows[0].area_capacity_policies_ready, areaCapacityPoliciesTable: result.rows[0].area_capacity_policies_table })).catch(() => ({ state: "unavailable" }))
            ]);
            const accountsC = await accountPools.C.query("SELECT current_database() AS database_name,to_regclass('public.users') IS NOT NULL AS account_table_exists,to_regclass('public.plans') IS NOT NULL AS plans_table_exists,to_regprocedure('public.subscription_has_valid_entitlement(uuid)') IS NOT NULL AS entitlement_function_exists,(EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_006_account_relationship_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_007_family_history_owner_integrity') AND EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_008_family_guest_account_invariant')) AS account_integrity_migration,(SELECT is_nullable='NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='account_memberships' AND column_name='family_id') AS family_membership_required,EXISTS(SELECT 1 FROM pg_constraint WHERE conname='account_memberships_guest_permissions_check' AND convalidated) AS guest_permissions_constrained,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_29_009_account_profiles') AS profile_identity_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_003_two_area_plan_access') AS plan_area_access_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_004_social_friend_entitlement') AS social_entitlements_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_005_stripe_plan_catalogue') AS stripe_plan_catalogue_ready,EXISTS(SELECT 1 FROM public.schema_migrations WHERE version='2026_12_30_006_keyed_area_entitlements') AS keyed_area_entitlements_ready,to_regclass('public.plan_area_entitlements') IS NOT NULL AS plan_area_entitlements_table,to_regclass('public.account_membership_area_permissions') IS NOT NULL AS membership_area_permissions_table").then((result) => ({ state: "connected", database: result.rows[0].database_name, accountTableExists: result.rows[0].account_table_exists, plansTableExists: result.rows[0].plans_table_exists, entitlementFunctionExists: result.rows[0].entitlement_function_exists, accountIntegrityMigration: result.rows[0].account_integrity_migration, familyMembershipRequired: result.rows[0].family_membership_required, guestPermissionsConstrained: result.rows[0].guest_permissions_constrained, profileIdentityReady: result.rows[0].profile_identity_ready, planAreaAccessReady: result.rows[0].plan_area_access_ready, socialEntitlementsReady: result.rows[0].social_entitlements_ready, stripePlanCatalogueReady: result.rows[0].stripe_plan_catalogue_ready, keyedAreaEntitlementsReady: result.rows[0].keyed_area_entitlements_ready, planAreaEntitlementsTable: result.rows[0].plan_area_entitlements_table, membershipAreaPermissionsTable: result.rows[0].membership_area_permissions_table })).catch(() => ({ state: "unavailable" }));
            const stripeApiConfigured = STRIPE_API_CONFIGURED;
            const stripePaymentLinksConfigured = STRIPE_PAYMENT_LINKS_CONFIGURED;
            const stripeCheckoutConfigured = stripeApiConfigured || STRIPE_STATIC_CHECKOUT_READY;
            const stripeWebhookConfigured = typeof STRIPE_WEBHOOK_SECRET === "string" && STRIPE_WEBHOOK_SECRET.startsWith("whsec_");
            const coreReady = accountsA.state === "connected" && accountsA.accountTableExists === true && accountsA.plansTableExists === true && accountsA.entitlementFunctionExists === true && accountsA.accountIntegrityMigration === true && accountsA.familyMembershipRequired === true && accountsA.guestPermissionsConstrained === true && accountsA.profileIdentityReady === true && accountsA.planAreaAccessReady === true && accountsA.socialEntitlementsReady === true && accountsA.stripePlanCatalogueReady === true && accountsA.keyedAreaEntitlementsReady === true && accountsA.planAreaEntitlementsTable === true && accountsA.membershipAreaPermissionsTable === true && accountsB.state === "connected" && accountsB.accountTableExists === true && accountsB.plansTableExists === true && accountsB.entitlementFunctionExists === true && accountsB.accountIntegrityMigration === true && accountsB.familyMembershipRequired === true && accountsB.guestPermissionsConstrained === true && accountsB.profileIdentityReady === true && accountsB.planAreaAccessReady === true && accountsB.socialEntitlementsReady === true && accountsB.stripePlanCatalogueReady === true && accountsB.keyedAreaEntitlementsReady === true && accountsB.planAreaEntitlementsTable === true && accountsB.membershipAreaPermissionsTable === true && accountsC.state === "connected" && accountsC.accountTableExists === true && accountsC.plansTableExists === true && accountsC.entitlementFunctionExists === true && accountsC.accountIntegrityMigration === true && accountsC.familyMembershipRequired === true && accountsC.guestPermissionsConstrained === true && accountsC.profileIdentityReady === true && accountsC.planAreaAccessReady === true && accountsC.socialEntitlementsReady === true && accountsC.stripePlanCatalogueReady === true && accountsC.keyedAreaEntitlementsReady === true && accountsC.planAreaEntitlementsTable === true && accountsC.membershipAreaPermissionsTable === true && directory.state === "connected" && directory.activeShards === 3 && directory.friendRelationshipsReady === true && directory.areaOperationsReady === true && directory.areaRegistryTable === true && directory.areaAccessAuditTable === true && directory.areaCapacityPoliciesReady === true && directory.areaCapacityPoliciesTable === true;
            const commerceReady = stripeCheckoutConfigured && stripeWebhookConfigured;
            const ok = coreReady;
            return json({
              ok,
              coreReady,
              commerceReady,
              service: "Southstabr Core API",
              databases: { accountsA, accountsB, accountsC, directory },
              routing: { strategy: "least-loaded-shard", defaultShard: "A", activeShards: directory.activeShards },
              payments: "stripe",
              stripeCheckoutConfigured,
              stripeWebhookConfigured,
              stripeApiConfigured,
              stripePaymentLinksConfigured,
              stripeStaticCheckoutReady: STRIPE_STATIC_CHECKOUT_READY,
              adminAccessMode: "github-pages-same-origin-owner-session",
              adminOwnerRegistryEnabled: true
            }, ok ? 200 : 503, origin);
          }
          if (req.method === "GET" && path === "/admin/auth/status") return await adminControl.status(req, origin);
          if (req.method === "POST" && path === "/admin/auth/bootstrap") return await adminControl.bootstrap(req, origin);
          if (req.method === "POST" && path === "/admin/auth/mfa-setup") return await adminControl.mfaSetup(req, origin);
          if (req.method === "POST" && path === "/admin/auth/activate-mfa") return await adminControl.activateMfa(req, origin);
          if (req.method === "POST" && path === "/admin/auth/login") return await adminControl.login(req, origin);
          if (req.method === "GET" && path === "/admin/auth/me") return await adminControl.me(req, origin);
          if (req.method === "POST" && path === "/admin/auth/logout") return await adminControl.logout(req, origin);
          if (req.method === "GET" && path === "/admin/overview") return await adminControl.overview(req, origin);
          if (req.method === "GET" && path === "/admin/contests") return await adminControl.contests(req, origin);
          if (req.method === "GET" && path === "/admin/accounts") return await adminControl.accounts(req, origin);
          if (req.method === "GET" && path === "/admin/plans") return await adminControl.plans(req, origin);
          if (req.method === "GET" && path === "/admin/commercial") return await adminControl.commercial(req, origin);
          if (req.method === "GET" && path === "/admin/areas") return await adminControl.areas(req, origin);
          if (req.method === "POST" && path === "/admin/contests/review") return await commercialHandlers.reviewContest(req, origin);
          if (req.method === "GET" && path === "/admin/audit") return await adminControl.audit(req, origin);
          if (req.method === "POST" && path === "/finance/token") return await createFinanceToken(req, origin);
          if (req.method === "POST" && path === "/finance/token/verify") return await verifyFinanceToken(req, origin);
          if (req.method === "POST" && path === "/commercial/write-conflict") return await recordFinanceWriteConflict(req, origin);
          if (req.method === "GET" && path === "/account/family") return await getFamilyOverview(req, origin);
          if (req.method === "GET" && path === "/account/friends") return await friendManagement.overview(req, origin);
          if (req.method === "POST" && path === "/account/friends/requests") return await friendManagement.sendRequest(req, origin);
          if (req.method === "POST" && path === "/account/friends/requests/accept") return await friendManagement.acceptRequest(req, origin);
          if (req.method === "POST" && path === "/account/friends/requests/decline") return await friendManagement.declineRequest(req, origin);
          if (req.method === "POST" && path === "/account/friends/requests/cancel") return await friendManagement.cancelRequest(req, origin);
          if (req.method === "POST" && path === "/account/friends/favourites") return await friendManagement.setFavourite(req, origin);
          if (req.method === "POST" && path === "/account/friends/remove") return await friendManagement.removeFriend(req, origin);
          if (req.method === "POST" && path === "/account/profile/display-name") return await friendManagement.updateDisplayName(req, origin);
          if (req.method === "POST" && path === "/account/family/invitations") return await createFamilyInvitation(req, origin);
          if (req.method === "POST" && path === "/account/family/remove") return await revokeFamilyGuest(req, origin);
          if (req.method === "POST" && path === "/account/family/members/permissions") return await familyManagement.setGuestPermissions(req, origin);
          if (req.method === "POST" && path === "/account/family/leave") return await familyManagement.leaveFamily(req, origin, "leave");
          if (req.method === "POST" && path === "/account/family/convert") return await familyManagement.leaveFamily(req, origin, "convert");
          if (req.method === "POST" && path === "/account/family/invitations/revoke") return await revokeFamilyInvitation(req, origin);
          if (req.method === "GET" && path === "/account/invitations/verify") return await verifyFamilyInvitation(req, origin);
          if (req.method === "POST" && path === "/account/invitations/accept") return await acceptFamilyInvitation(req, origin);
          if (req.method === "POST" && path === "/account/invitations/register") return await registerFamilyInvitation(req, origin);
          if (req.method === "GET" && path === "/areas/status") return await areaOperationsHandlers.status(req, origin);
          if (req.method === "POST" && path === "/commercial/areas/save") return await areaOperationsHandlers.saveArea(req, origin);
          if (req.method === "POST" && path === "/commercial/areas/operations") return await areaOperationsHandlers.setOperations(req, origin);
          if (req.method === "GET" && path === "/commercial/areas/capacity") return await areaOperationsHandlers.getCapacityPolicies(req, origin);
          if (req.method === "POST" && path === "/commercial/areas/capacity/save") return await areaOperationsHandlers.saveCapacityPolicy(req, origin);
          if (req.method === "POST" && path === "/access/check") return await checkSystemAccess(req, origin);
          if (req.method === "GET" && path === "/plans") return await plans(origin);
          if (req.method === "GET" && path === "/commercial/overview") return await commercialHandlers.overview(req, origin);
          if (req.method === "POST" && path === "/checkout/create") return await createCheckout(req, origin);
          if (req.method === "POST" && path === "/subscriptions/renew") return await createRenewalCheckout(req, origin);
          if (req.method === "POST" && path === "/subscriptions/checkout") return await createRenewalCheckout(req, origin);
          if (req.method === "POST" && path === "/subscriptions/change/preview") return await commercialHandlers.previewPlanChange(req, origin);
          if (req.method === "POST" && path === "/subscriptions/change") return await commercialHandlers.changePlan(req, origin);
          if (req.method === "POST" && path === "/subscriptions/change/cancel") return await commercialHandlers.cancelPlanChange(req, origin);
          if (req.method === "POST" && path === "/commercial/occurrences/review") return await commercialHandlers.reviewOccurrence(req, origin);
          if (req.method === "POST" && path === "/commercial/occurrences/void") return await commercialHandlers.voidOccurrence(req, origin);
          if (req.method === "POST" && path === "/commercial/occurrences/contest") return await commercialHandlers.submitOccurrenceContest(req, origin);
          if (req.method === "POST" && path === "/commercial/contests/review") return await commercialHandlers.reviewContest(req, origin);
          if (req.method === "POST" && path === "/commercial/enforcement/config/publish") return await commercialHandlers.publishEnforcementConfig(req, origin);
          if (req.method === "POST" && path === "/commercial/penalties/create") return await commercialHandlers.createPenaltyCheckout(req, origin);
          if (req.method === "POST" && path === "/commercial/penalties/retry") return await commercialHandlers.retryPenaltyCheckout(req, origin);
          if (req.method === "POST" && path === "/commercial/warnings/acknowledge") return await commercialHandlers.acknowledgeWarning(req, origin);
          if (req.method === "POST" && path === "/commercial/policies/publish") return await commercialHandlers.publishPolicy(req, origin);
          if (req.method === "POST" && path === "/commercial/plans/availability") return await commercialHandlers.setPlanAvailability(req, origin);
          if (req.method === "POST" && path === "/commercial/plans/save") return await commercialHandlers.savePlan(req, origin);
          if (req.method === "GET" && path === "/payments/current") return await currentPayment(req, origin);
          if (req.method === "POST" && path === "/webhooks/stripe") return await stripeWebhook(req);
          if (req.method === "POST" && path === "/auth/login") return await login(req, origin);
          if (req.method === "POST" && path === "/auth/recovery/create") return await createRecoveryCode(req, origin);
          if (req.method === "POST" && path === "/auth/recovery/reset") return await resetPasswordWithRecoveryCode(req, origin);
          if (req.method === "GET" && path === "/auth/me") return await me(req, origin);
          if (req.method === "POST" && path === "/activity/access") return await trackAccess(req, origin);
          if (req.method === "POST" && path === "/auth/logout") return await logout(req, origin);
          return json({ error: "not_found" }, 404, origin);
        } catch (error) {
          const status = Number.isInteger(error.status) ? error.status : 500;
          if (status >= 500) console.error("[southstabr-core-api] request failed", error.message);
          return json({
            error: status >= 500 ? "internal_error" : "invalid_request",
            message: status >= 500 ? "The service could not complete this request." : error.message
          }, status, origin);
        }
      });
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 503;
      if (status >= 500) console.error("[southstabr-core-api] shard resolution failed", error.message);
      return json({ error: "routing_unavailable", message: "The account routing service is temporarily unavailable." }, status >= 500 ? 503 : status, origin);
    }
  }
};
export {
  index_default as default
};
/*! Bundled license information:

@neondatabase/serverless/index.mjs:
  (*! Bundled license information:
  
  ieee754/index.js:
    (*! ieee754. BSD-3-Clause License. Feross Aboukhadijeh <https://feross.org/opensource> *)
  
  buffer/index.js:
    (*!
     * The buffer module from node.js, for the browser.
     *
     * @author   Feross Aboukhadijeh <https://feross.org>
     * @license  MIT
     *)
  *)
*/
