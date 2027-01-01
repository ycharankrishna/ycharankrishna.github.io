// Checks every pair of 8-bit numbers at every precision: 196,608 products.
`timescale 1ns/1ps
module mul8_tb;
    reg clk = 0, rst = 1, start = 0;
    reg [1:0] prec = 0;
    reg [7:0] a = 0, b = 0;
    wire valid;
    wire [15:0] p;
    mul8 dut (.clk(clk), .rst(rst), .start(start), .prec(prec), .a(a), .b(b), .valid(valid), .p(p));
    always #5 clk = ~clk;

    reg [15:0] want [0:3];
    integer n, sent = 0, seen = 0, bad = 0;
    reg [7:0] keep;

    always @(posedge clk) if (valid) begin
        if (p !== want[seen & 3]) begin
            bad = bad + 1;
            if (bad < 10) $display("wrong at %0d: got %0d, want %0d", seen, p, want[seen & 3]);
        end
        seen = seen + 1;
    end

    initial begin
        repeat (3) @(negedge clk);
        rst = 0;
        for (n = 0; n < 3 * 65536; n = n + 1) begin
            @(negedge clk);
            start = 1; prec = n / 65536; {a, b} = n[15:0];
            keep = prec == 2 ? 8'hF0 : prec == 1 ? 8'hFC : 8'hFF;
            want[sent & 3] = (a & keep) * (b & keep);
            sent = sent + 1;
        end
        @(negedge clk) start = 0;
        repeat (6) @(negedge clk);
        $display("checked %0d products, %0d wrong", seen, bad);
        $finish;
    end
endmodule
