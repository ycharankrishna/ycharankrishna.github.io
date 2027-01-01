// mul8: an 8 x 8 unsigned multiplier with a 3-stage pipeline.
// Written for this website as a small, readable demo.
//
// prec picks how many upper bits of each operand are used:
//   2'd0 = 8 bits (exact)   2'd1 = 6 bits   2'd2 = 4 bits
// Dropping low bits stops part of the array from switching.

module mul8 (
    input  wire        clk,
    input  wire        rst,
    input  wire        start,
    input  wire [1:0]  prec,
    input  wire [7:0]  a,
    input  wire [7:0]  b,
    output reg         valid,
    output reg  [15:0] p
);
    // Stage 1: trim the operands and hold them
    wire [7:0] keep = (prec == 2'd2) ? 8'hF0 :
                      (prec == 2'd1) ? 8'hFC : 8'hFF;
    reg  [7:0] x, y;
    reg        v1, v2;

    // Stage 2: eight partial products, squeezed into a sum and a carry
    wire [15:0] pp [0:7];
    genvar i;
    generate
        for (i = 0; i < 8; i = i + 1) begin : row
            assign pp[i] = {8'b0, x & {8{y[i]}}} << i;
        end
    endgenerate

    wire [15:0] s1, c1, s2, c2, s3, c3, s4, c4, s5, c5, s6, c6;
    csa u1 (pp[0], pp[1], pp[2], s1, c1);
    csa u2 (pp[3], pp[4], pp[5], s2, c2);
    csa u3 (s1, c1, s2, s3, c3);
    csa u4 (c2, pp[6], pp[7], s4, c4);
    csa u5 (s3, c3, s4, s5, c5);
    csa u6 (s5, c5, c4, s6, c6);

    reg [15:0] s, c;

    // Stage 3: one ordinary addition gives the product
    always @(posedge clk) begin
        if (rst) begin
            {v1, v2, valid} <= 3'b0;
            {x, y} <= 16'b0;
            {s, c} <= 32'b0;
            p <= 16'b0;
        end else begin
            v1 <= start;
            v2 <= v1;
            valid <= v2;
            if (start) begin
                x <= a & keep;
                y <= b & keep;
            end
            if (v1) begin
                s <= s6;
                c <= c6;
            end
            if (v2) p <= s + c;
        end
    end
endmodule

// Carry-save adder: three numbers in, two numbers out, no carry chain
module csa (
    input  wire [15:0] a, b, c,
    output wire [15:0] sum, carry
);
    assign sum   = a ^ b ^ c;
    assign carry = {((a & b) | (a & c) | (b & c))} << 1;
endmodule
